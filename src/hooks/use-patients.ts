'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, query, orderBy, getDoc, collectionGroup, type DocumentData } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useCollection } from '@/firebase/firestore/use-collection';

/**
 * Hook para obtener la lista de pacientes de forma eficiente.
 * Se utilizan 3 listeners independientes para evitar el anidamiento y la saturación de conexiones.
 */
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  
  const [metadataMap, setMetadataMap] = useState<Map<string, PatientMetadata>>(new Map());
  const [piiMap, setPiiMap] = useState<Map<string, PatientPII>>(new Map());
  const [clinicalMap, setClinicalMap] = useState<Map<string, PatientClinicalSummary>>(new Map());
  const [loadingStates, setLoadingStates] = useState({ meta: true, pii: true, clinical: true });

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    // 1. Listener para Metadatos Raíz
    const qMetadata = query(collection(firestore, 'patients'), orderBy('status', 'asc'));
    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      const newMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => newMap.set(d.id, d.data() as PatientMetadata));
      setMetadataMap(newMap);
      setLoadingStates(prev => ({ ...prev, meta: false }));
    }, (err) => console.error("Error fetching metadata:", err));

    // 2. Listener para PII (Identidad)
    const qPII = query(collectionGroup(firestore, 'pii'));
    const unsubPII = onSnapshot(qPII, (snapshot) => {
      const newMap = new Map<string, PatientPII>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newMap.set(patientId, d.data() as PatientPII);
      });
      setPiiMap(newMap);
      setLoadingStates(prev => ({ ...prev, pii: false }));
    }, (err) => console.error("Error fetching PII:", err));

    // 3. Listener para Resúmenes Clínicos
    const qClinical = query(collectionGroup(firestore, 'clinical'));
    const unsubClinical = onSnapshot(qClinical, (snapshot) => {
      const newMap = new Map<string, PatientClinicalSummary>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) clinicalMap.set(patientId, d.data() as PatientClinicalSummary);
      });
      setClinicalMap(newMap);
      setLoadingStates(prev => ({ ...prev, clinical: false }));
    }, (err) => console.error("Error fetching clinical data:", err));

    return () => {
      unsubMetadata();
      unsubPII();
      unsubClinical();
    };
  }, [firestore, user, isUserLoading]);

  // Mezclar los datos en memoria de forma reactiva
  const patients = useMemo(() => {
    const merged: Patient[] = Array.from(metadataMap.values()).map(meta => {
      const pii = piiMap.get(meta.id);
      const clinical = clinicalMap.get(meta.id);
      return {
        ...meta,
        nombre: pii?.nombre || 'Acceso Restringido',
        rut: pii?.rut || meta.id,
        ...clinical
      } as Patient;
    });
    return merged.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [metadataMap, piiMap, clinicalMap]);

  const loading = loadingStates.meta || loadingStates.pii || loadingStates.clinical;

  return { patients, loading, refetch: () => {} };
}

/**
 * Hook para obtener un paciente completo (Metadata + PII + Clinical)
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

    setLoading(true);
    
    // Un solo listener para el documento raíz
    const unsubMetadata = onSnapshot(doc(firestore, 'patients', patientId), async (snap) => {
      if (!snap.exists()) {
        setPatient(null);
        setLoading(false);
        return;
      }

      const metadata = snap.data() as PatientMetadata;

      // Traer los detalles por separado (pueden estar restringidos por reglas)
      try {
        const [piiSnap, clinicalSnap] = await Promise.all([
          getDoc(doc(firestore, `patients/${patientId}/pii`, 'identity')),
          getDoc(doc(firestore, `patients/${patientId}/clinical`, 'summary'))
        ]);

        const pii = piiSnap.exists() ? piiSnap.data() as PatientPII : null;
        const clinical = clinicalSnap.exists() ? clinicalSnap.data() as PatientClinicalSummary : null;

        setPatient({
          ...metadata,
          id: snap.id,
          nombre: pii?.nombre || 'Acceso Restringido',
          rut: pii?.rut || 'Acceso Restringido',
          ...clinical
        } as Patient);
      } catch (err) {
        console.warn("Acceso parcial a datos del paciente:", err);
        setPatient({ ...metadata, id: snap.id, nombre: 'Acceso Restringido' } as Patient);
      } finally {
        setLoading(false);
      }
    }, (err) => {
      setError(err);
      setLoading(false);
    });

    return () => unsubMetadata();
  }, [firestore, patientId, user, isUserLoading]);

  return { patient, loading, error };
}

export function usePatientEncounters(patientId?: string) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();

    const collectionRef = useMemo(() => {
        if (!firestore || isUserLoading || !user || !patientId) return null;
        return query(
            collection(firestore, `patients/${patientId}/encounters`),
            orderBy('fechaAtencion', 'desc')
        );
    }, [firestore, patientId, user, isUserLoading]);
    
    const { data, isLoading: collectionLoading, error } = useCollection<Encounter>(collectionRef);
    const loading = isUserLoading || (!!user && collectionLoading);
    
    return { encounters: data, loading, error };
}

/**
 * Optimizado para el Dashboard: Trae todas las atenciones en una sola petición masiva
 */
export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    setIsLoading(true);
    
    // Consulta masiva optimizada mediante Collection Group
    const q = query(collectionGroup(firestore, 'encounters'), orderBy('fechaAtencion', 'desc'));
    
    const unsub = onSnapshot(q, (snapshot) => {
        const all: Encounter[] = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
        setEncounters(all);
        setIsLoading(false);
    }, (err) => {
        console.error("Error en useAllEncounters:", err);
        setIsLoading(false);
    });

    return () => unsub();
  }, [firestore, user, isUserLoading]);

  return { encounters, isLoading, error: null };
}
