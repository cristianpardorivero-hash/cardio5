'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  query, 
  orderBy, 
  getDoc, 
  collectionGroup, 
  type DocumentData, 
  FirestoreError 
} from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useUserProfile } from '@/hooks/use-user-profile';

/**
 * Hook para obtener la lista de pacientes de forma eficiente.
 * Utiliza una estructura consolidada para evitar errores de aserción interna en Firestore.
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

  // Estabilizar consultas mediante useMemo para evitar recreación de targets en el SDK
  const qMetadata = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'patients'), orderBy('status', 'asc'));
  }, [firestore]);

  const qPII = useMemo(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'pii'));
  }, [firestore]);

  const qClinical = useMemo(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'clinical'));
  }, [firestore]);

  useEffect(() => {
    if (!firestore || isUserLoading || !user || !qMetadata || !qPII || !qClinical) return;

    let isMounted = true;

    // 1. Listener para Metadatos Raíz
    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => newMap.set(d.id, d.data() as PatientMetadata));
      setData(prev => ({ 
        ...prev, 
        metadata: newMap, 
        loading: { ...prev.loading, meta: false } 
      }));
    }, (err) => {
      if (!isMounted) return;
      console.warn("Error fetching metadata:", err);
      setData(prev => ({ ...prev, loading: { ...prev.loading, meta: false } }));
    });

    // 2. Listener para PII (Identidad)
    const unsubPII = onSnapshot(qPII, (snapshot) => {
      if (!isMounted) return;
      const newMap = new Map<string, PatientPII>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newMap.set(patientId, d.data() as PatientPII);
      });
      setData(prev => ({ 
        ...prev, 
        pii: newMap, 
        loading: { ...prev.loading, pii: false } 
      }));
    }, (err) => {
      if (!isMounted) return;
      console.info("Acceso a identidad limitado por reglas de seguridad.");
      setData(prev => ({ ...prev, loading: { ...prev.loading, pii: false } }));
    });

    // 3. Listener para Resúmenes Clínicos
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
      if (!isMounted) return;
      console.info("Acceso clínico restringido.");
      setData(prev => ({ ...prev, loading: { ...prev.loading, clinical: false } }));
    });

    return () => {
      isMounted = false;
      unsubMetadata();
      unsubPII();
      unsubClinical();
    };
  }, [firestore, user, isUserLoading, qMetadata, qPII, qClinical]);

  const patients = useMemo(() => {
    const merged: Patient[] = Array.from(data.metadata.values()).map(meta => {
      const pii = data.pii.get(meta.id);
      const clinical = data.clinical.get(meta.id);
      return {
        ...meta,
        nombre: pii?.nombre || 'Acceso Restringido',
        rut: pii?.rut || 'N/A',
        ...clinical
      } as Patient;
    });
    return merged.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [data.metadata, data.pii, data.clinical]);

  const loading = data.loading.meta || data.loading.pii || data.loading.clinical;

  return { patients, loading, refetch: () => {} };
}

/**
 * Hook para obtener un paciente completo combinando sus segmentos.
 */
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
          ...clinical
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

/**
 * Hook para obtener atenciones de un paciente de forma segura.
 */
export function usePatientEncounters(patientId?: string) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const { isAdmin, isClinico, isLoading: profileLoading } = useUserProfile();
    
    const [encounters, setEncounters] = useState<Encounter[] | null>(null);
    const [loading, setLoading] = useState(true);

    const qEncounters = useMemo(() => {
      if (!firestore || !patientId) return null;
      return query(
        collection(firestore, `patients/${patientId}/encounters`),
        orderBy('fechaAtencion', 'desc')
      );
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
            setEncounters(results);
            setLoading(false);
        }, (err) => {
            if (!isMounted) return;
            console.info("Acceso a atenciones restringido.");
            setEncounters([]);
            setLoading(false);
        });

        return () => { isMounted = false; unsubscribe(); };
    }, [qEncounters, user, isUserLoading, isAdmin, isClinico, profileLoading, firestore, patientId]);
    
    return { encounters, loading, error: null };
}

/**
 * Trae todas las atenciones globales mediante Collection Group.
 */
export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const qAllEncounters = useMemo(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'encounters'), orderBy('fechaAtencion', 'desc'));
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
        if (!isMounted) return;
        console.info("Acceso a historial de atenciones restringido.");
        setEncounters([]);
        setIsLoading(false);
    });

    return () => { isMounted = false; unsub(); };
  }, [qAllEncounters, user, isUserLoading, firestore]);

  return { encounters, isLoading, error: null };
}