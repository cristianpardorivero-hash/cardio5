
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
    if (!firestore) return null;
    return collection(firestore, 'patients');
  }, [firestore]);

  const qPII = useMemo(() => {
    if (!firestore) return null;
    return collectionGroup(firestore, 'pii');
  }, [firestore]);

  const qClinical = useMemo(() => {
    if (!firestore) return null;
    return collectionGroup(firestore, 'clinical');
  }, [firestore]);

  useEffect(() => {
    if (!firestore || isUserLoading || !user || !qMetadata || !qPII || !qClinical) return;

    let isMounted = true;

    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => {
        const item = d.data() as PatientMetadata;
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

    const unsubPII = onSnapshot(qPII, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientPII>();
      snapshot.docs.forEach(d => {
        // En una subcolección, d.ref.parent.parent es el documento del paciente
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newMap.set(patientId, d.data() as PatientPII);
      });
      setData(prev => ({ 
        ...prev, 
        pii: newMap, 
        loading: { ...prev.loading, pii: false } 
      }));
    }, (err: any) => {
      console.error("🔥 ERROR CRÍTICO AL BUSCAR PII. Detalles:", err.code, err.message);
      // Solo el Clinico vería esto si el error ocurre. Esto nos dará la pista final en Vercel.
      alert(`[ERROR PII DETECTADO] Reenvíe esta captura de pantalla a Antigravity:\n\nCódigo: ${err.code}\nMensaje: ${err.message}`);
      if (isMounted) setData(prev => ({ ...prev, loading: { ...prev.loading, pii: false } }));
    });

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
    return Array.from(data.metadata.values()).map(meta => {
      const pii = data.pii.get(meta.id);
      const clinical = data.clinical.get(meta.id);
      
      return {
        ...meta,
        nombre: pii?.nombre || 'Acceso Restringido',
        rut: pii?.rut || 'N/A',
        // Fusionar datos clínicos si existen
        ...(clinical || {})
      } as Patient;
    }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [data.metadata, data.pii, data.clinical]);

  const loading = data.loading.meta || data.loading.pii || data.loading.clinical;

  return { patients, loading, refetch: () => {} };
}

export function usePatient(patientId?: string) {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    if (!firestore || isUserLoading || !user || !patientId) {
      if (!patientId) setLoading(false);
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
          getDoc(doc(firestore, `patients/${patientId}/pii`, 'identity')).catch(() => null),
          getDoc(doc(firestore, `patients/${patientId}/clinical`, 'summary')).catch(() => null)
        ]);

        if (!isMounted) return;

        const pii = piiSnap?.exists() ? piiSnap.data() as PatientPII : null;
        const clinical = clinicalSnap?.exists() ? clinicalSnap.data() as PatientClinicalSummary : null;

        setPatient({
          ...metadata,
          id: snap.id,
          nombre: pii?.nombre || 'Acceso Restringido',
          rut: pii?.rut || 'Acceso Restringido',
          ...(clinical || {})
        } as Patient);
      } catch (err) {
        if (isMounted) setPatient({ ...metadata, id: snap.id, nombre: 'Acceso Restringido' } as Patient);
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
  }, [firestore, patientId, user, isUserLoading]);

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
    if (!firestore) return null;
    return collectionGroup(firestore, 'encounters');
  }, [firestore]);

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
        if (isMounted) {
            setEncounters([]);
            setIsLoading(false);
        }
    });

    return () => { isMounted = false; unsub(); };
  }, [qAllEncounters, user, isUserLoading, firestore]);

  return { encounters, isLoading, error: null };
}
