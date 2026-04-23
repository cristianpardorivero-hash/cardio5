
'use client';

import { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  query, 
  getDoc, 
  collectionGroup, 
  DocumentData
} from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useUserProfile } from '@/hooks/use-user-profile';

/**
 * Hook para obtener la lista de pacientes de forma eficiente y estable.
 * Utiliza collectionGroup para sincronizar identidad y clínica en masa.
 */
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const { isAdmin, isClinico, isLoading: isProfileLoading } = useUserProfile();
  
  const [data, setData] = useState<{
    metadata: Map<string, PatientMetadata>;
    pii: Map<string, PatientPII>;
    clinical: Map<string, PatientClinicalSummary>;
    loading: { meta: boolean; pii: boolean; clinical: boolean };
  }>({
    metadata: new Map(),
    pii: new Map(),
    clinical: new Map(),
    loading: { meta: true, pii: true, clinical: true }
  });

  const qMetadata = useMemo(() => {
    if (!firestore || isProfileLoading || isUserLoading) return null;
    return collection(firestore, 'patients');
  }, [firestore, isProfileLoading, isUserLoading]);

  const qPII = useMemo(() => {
    // Iniciamos la consulta PII lo antes posible solo para clínicos.
    // Las reglas de seguridad de Firestore (Escudo Médico) se encargarán del bloqueo real para Administradores.
    if (!firestore || isUserLoading || !isClinico) return null; 
    return collectionGroup(firestore, 'pii');
  }, [firestore, isUserLoading, isClinico]);

  const qClinical = useMemo(() => {
    if (!firestore || isProfileLoading || isUserLoading) return null;
    return collectionGroup(firestore, 'clinical');
  }, [firestore, isProfileLoading, isUserLoading]);

  useEffect(() => {
    // Separamos la inicialización para no bloquear metadata/clinical si PII no corre
    if (!firestore || isUserLoading || !user || !qMetadata || !qClinical) return;

    let isMounted = true;

    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => {
        const item = d.data() as PatientMetadata;
        if (newMap.size < 3) console.log("📦 [DEBUG META] ID cargado:", d.id);
        newMap.set(d.id, { ...item, id: d.id });
      });
      setData(prev => ({ 
        ...prev, 
        metadata: newMap, 
        loading: { ...prev.loading, meta: false } 
      }));
    }, (err) => {
      if (isMounted) setData(prev => ({ ...prev, loading: { ...prev.loading, meta: false } }));
    });

    let unsubPII = () => {};
    
    if (qPII) {
      unsubPII = onSnapshot(qPII as any, (snapshot: any) => {
        if (!isMounted) return;
        console.log("🔓 [DEBUG PII] Snapshot recibida. Docs:", snapshot.docs.length);
        const newMap = new Map<string, PatientPII>();
        snapshot.docs.forEach((d: any) => {
          const patientId = d.ref.parent.parent?.id;
          if (patientId) newMap.set(patientId, d.data() as PatientPII);
        });
        setData(prev => ({ 
          ...prev, 
          pii: newMap, 
          loading: { ...prev.loading, pii: false } 
        }));
      }, (err: any) => {
        console.error("🔥 [DEBUG PII] ERROR COMPLETO:", err);
        console.log("👤 [DEBUG PII] Usuario UID:", user?.uid);
        console.log("📜 [DEBUG PII] Metadata loading:", isProfileLoading);
        console.log("🛡️ [DEBUG PII] IsAdmin (frontend):", isAdmin);
        
        if (err.code === 'permission-denied') {
            console.warn("🔐 Bloqueo PII intencional (Firebase Rules). Evaluando perfil a Administrador...");
        } else {
            console.error("🔥 ERROR CRÍTICO PII:", err);
        }
        if (isMounted) setData(prev => ({ ...prev, loading: { ...prev.loading, pii: false } }));
      });
    } else {
       // Si qPII es null (Ejem. Usuario es Admin), libera el estado de carga
       if (isMounted) setData(prev => ({ ...prev, loading: { ...prev.loading, pii: false } }));
    }

    const unsubClinical = onSnapshot(qClinical, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientClinicalSummary>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newMap.set(patientId, d.data() as PatientClinicalSummary);
      });
      setData(prev => ({ 
        ...prev, 
        clinical: newMap, 
        loading: { ...prev.loading, clinical: false } 
      }));
    }, (err) => {
      console.error("🔥 ERROR CLINICAL:", err);
      alert(`[ERROR] Falló la descarga de Historia Clínica.\nMotivo: ${err.message}`);
      if (isMounted) setData(prev => ({ ...prev, loading: { ...prev.loading, clinical: false } }));
    });

    return () => {
      isMounted = false;
      unsubMetadata();
      unsubPII();
      unsubClinical();
    };
  }, [firestore, user, isUserLoading, qMetadata, qPII, qClinical]);

  const patients = useMemo(() => {
    return Array.from(data.metadata.values()).map((meta, index) => {
      const pii = data.pii.get(meta.id);
      const clinical = data.clinical.get(meta.id);
      
      if (index < 3) {
        console.log(`🔗 [DEBUG JOIN] Paciente ${index}: meta.id="${meta.id}", piiFound=${!!pii}`);
        if (!pii && data.pii.size > 0) {
            console.log(`📡 [DEBUG JOIN] PII Map Keys (muestra de 3):`, Array.from(data.pii.keys()).slice(0, 3));
        }
      }

      return {
        ...meta,
        nombre: pii?.nombre || (isAdmin ? `PACIENTE-${meta.id.substring(0, 6).toUpperCase()}` : 'Acceso Restringido'),
        rut: pii?.rut || (isAdmin ? `COD-${meta.id.substring(6, 12).toUpperCase()}` : 'N/A'),
        // Fusionar datos clínicos si existen
        ...(clinical || {})
      } as Patient;
    }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [data.metadata, data.pii, data.clinical, isAdmin]);

  const loading = data.loading.meta || data.loading.pii || data.loading.clinical;

  return { patients, loading, refetch: () => {} };
}

export function usePatient(patientId?: string) {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const { isAdmin, isClinico, isLoading: profileLoading } = useUserProfile();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    if (!firestore || isUserLoading || profileLoading || !user || !patientId) {
      if (!patientId && !isUserLoading && !profileLoading) setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    
    const unsubMetadata = onSnapshot(doc(firestore, 'patients', patientId), async (snap) => {
      if (!isMounted) return;
      if (!snap.exists()) {
        setPatient(null);
        setLoading(false);
        return;
      }

      const metadata = snap.data() as PatientMetadata;

      try {
        const [piiSnap, clinicalSnap] = await Promise.all([
          // Solo descargar PII si es clínico para ahorrar lecturas y aplicar la regla estricta local
          isClinico ? getDoc(doc(firestore, `patients/${patientId}/pii`, 'identity')).catch(() => null) : Promise.resolve(null),
          getDoc(doc(firestore, `patients/${patientId}/clinical`, 'summary')).catch(() => null)
        ]);

        if (!isMounted) return;

        const pii = piiSnap?.exists() ? piiSnap.data() as PatientPII : null;
        const clinical = clinicalSnap?.exists() ? clinicalSnap.data() as PatientClinicalSummary : null;

        setPatient({
          ...metadata,
          id: snap.id,
          nombre: isClinico ? (pii?.nombre || 'Desconocido') : (isAdmin ? `PACIENTE-${snap.id.substring(0, 6).toUpperCase()}` : 'Acceso Restringido'),
          rut: isClinico ? (pii?.rut || 'Desconocido') : (isAdmin ? `COD-${snap.id.substring(6, 12).toUpperCase()}` : 'Acceso Restringido'),
          ...(clinical || {})
        } as Patient);
      } catch (err) {
        if (isMounted) setPatient({ ...metadata, id: snap.id, nombre: isAdmin ? `PACIENTE-${snap.id.substring(0, 6).toUpperCase()}` : 'Acceso Restringido' } as Patient);
      } finally {
        if (isMounted) setLoading(false);
      }
    }, (err) => {
      if (isMounted) {
        setError(err);
        setLoading(false);
      }
    });

    return () => { isMounted = false; unsubMetadata(); };
  }, [firestore, patientId, user, isUserLoading, profileLoading, isClinico, isAdmin]);

  return { patient, loading, error };
}

export function usePatientEncounters(patientId?: string) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const { isAdmin, isClinico, isLoading: profileLoading } = useUserProfile();
    const [encounters, setEncounters] = useState<Encounter[] | null>(null);
    const [loading, setLoading] = useState(true);

    const qEncounters = useMemo(() => {
      if (!firestore || !patientId) return null;
      return query(collection(firestore, `patients/${patientId}/encounters`));
    }, [firestore, patientId]);

    useEffect(() => {
        if (!firestore || isUserLoading || profileLoading || !user || !patientId || !qEncounters) {
            setLoading(isUserLoading || profileLoading);
            return;
        }

        if (!isAdmin && !isClinico) {
            setEncounters([]);
            setLoading(false);
            return;
        }

        let isMounted = true;
        setLoading(true);
        const unsubscribe = onSnapshot(qEncounters, (snapshot) => {
            if (!isMounted) return;
            const results = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
            results.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
            setEncounters(results);
            setLoading(false);
        }, (err) => {
            if (isMounted) {
                setEncounters([]);
                setLoading(false);
            }
        });

        return () => { isMounted = false; unsubscribe(); };
    }, [qEncounters, user, isUserLoading, isAdmin, isClinico, profileLoading, firestore, patientId]);
    
    return { encounters, loading, error: null };
}

export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const qAllEncounters = useMemo(() => {
    // PREVENCIÓN RACE CONDITION: Esperar a que Firebase Auth tenga el token listo, sino Google Cloud rechazará con PERMISSION_DENIED
    if (!firestore || !user || isUserLoading) return null;
    return collectionGroup(firestore, 'encounters');
  }, [firestore, user, isUserLoading]);

  useEffect(() => {
    if (!firestore || isUserLoading || !user || !qAllEncounters) return;

    let isMounted = true;
    setIsLoading(true);
    
    const unsub = onSnapshot(qAllEncounters, (snapshot) => {
        if (!isMounted) return;
        const all: Encounter[] = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
        setEncounters(all);
        setIsLoading(false);
    }, (err) => {
        console.error("🔥 ERROR ENCOUNTERS:", err);
        alert(`[ERROR] Falló la descarga masiva de Atenciones / Encounters.\nMotivo: ${err.message}`);
        if (isMounted) {
            setEncounters([]);
            setIsLoading(false);
        }
    });

    return () => { isMounted = false; unsub(); };
  }, [qAllEncounters, user, isUserLoading, firestore]);

  return { encounters, isLoading, error: null };
}
