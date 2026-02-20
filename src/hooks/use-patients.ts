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
 * Hook principal para obtener la lista de pacientes.
 * Se han separado los efectos para evitar bucles infinitos y bloqueos de memoria.
 */
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  
  const [metadata, setMetadata] = useState<PatientMetadata[]>([]);
  const [piiMap, setPiiMap] = useState<Record<string, PatientPII>>({});
  const [clinicalMap, setClinicalMap] = useState<Record<string, PatientClinicalSummary>>({});
  const [loadingStates, setLoadingStates] = useState({ 
    meta: true, 
    pii: true, 
    clinical: true 
  });

  // 1. Escucha de Metadata (Colección base de pacientes)
  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    const q = collection(firestore, 'patients');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as PatientMetadata));
      setMetadata(docs);
      setLoadingStates(prev => ({ ...prev, meta: false }));
    }, (err) => {
      console.error("Error en Metadata:", err);
      setLoadingStates(prev => ({ ...prev, meta: false }));
    });

    return () => unsubscribe();
  }, [firestore, user, isUserLoading]);

  // 2. Escucha de PII (Datos personales - Collection Group)
  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    const q = collectionGroup(firestore, 'pii');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newPii: Record<string, PatientPII> = {};
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newPii[patientId] = d.data() as PatientPII;
      });
      setPiiMap(newPii);
      setLoadingStates(prev => ({ ...prev, pii: false }));
    }, (err) => {
      console.error("Error en PII:", err);
      setLoadingStates(prev => ({ ...prev, pii: false }));
    });

    return () => unsubscribe();
  }, [firestore, user, isUserLoading]);

  // 3. Escucha de Clínica (Resumen clínico - Collection Group)
  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    const q = collectionGroup(firestore, 'clinical');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newClinical: Record<string, PatientClinicalSummary> = {};
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newClinical[patientId] = d.data() as PatientClinicalSummary;
      });
      setClinicalMap(newClinical);
      setLoadingStates(prev => ({ ...prev, clinical: false }));
    }, (err) => {
      console.error("Error en Clínica:", err);
      setLoadingStates(prev => ({ ...prev, clinical: false }));
    });

    return () => unsubscribe();
  }, [firestore, user, isUserLoading]);

  // Unión de datos optimizada con useMemo
  const patients = useMemo(() => {
    return metadata.map(meta => ({
      ...meta,
      nombre: piiMap[meta.id]?.nombre || 'Acceso Restringido',
      rut: piiMap[meta.id]?.rut || 'N/A',
      ...(clinicalMap[meta.id] || {})
    })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [metadata, piiMap, clinicalMap]);

  const loading = loadingStates.meta || loadingStates.pii || loadingStates.clinical;

  return { patients, loading, refetch: () => {} };
}

/**
 * Hook para obtener un solo paciente con sus subcolecciones.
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

/**
 * Hook para obtener todos los encuentros de un paciente específico.
 */
export function usePatientEncounters(patientId?: string) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const { isAdmin, isClinico, isLoading: profileLoading } = useUserProfile();
    const [encounters, setEncounters] = useState<Encounter[] | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!firestore || isUserLoading || profileLoading || !user || !patientId) {
            setLoading(isUserLoading || profileLoading);
            return;
        }

        if (!isAdmin && !isClinico) {
            setEncounters([]);
            setLoading(false);
            return;
        }

        const q = query(collection(firestore, `patients/${patientId}/encounters`));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const results = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
            results.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
            setEncounters(results);
            setLoading(false);
        }, () => {
            setEncounters([]);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user, isUserLoading, isAdmin, isClinico, profileLoading, firestore, patientId]);
    
    return { encounters, loading, error: null };
}

/**
 * Hook global para obtener todos los encuentros (Dashboard).
 */
export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    const q = collectionGroup(firestore, 'encounters');
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const all: Encounter[] = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
        // Ordenar por fecha para el Dashboard
        all.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
        setEncounters(all);
        setIsLoading(false);
    }, (err) => {
        console.error("Error en AllEncounters:", err);
        setEncounters([]);
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user, isUserLoading, firestore]);

  return { encounters, isLoading, error: null };
}