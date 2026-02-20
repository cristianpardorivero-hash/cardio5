'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, query, orderBy, getDoc, getDocs, collectionGroup } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useCollection } from '@/firebase/firestore/use-collection';

/**
 * Hook para obtener la lista de pacientes de forma eficiente.
 * Utiliza Collection Group para evitar el problema N+1 de peticiones.
 */
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    setLoading(true);

    // 1. Escuchar metadatos raíz
    const qMetadata = query(collection(firestore, 'patients'), orderBy('status', 'asc'));
    
    // Usamos múltiples snapshots para traer los datos en bloque
    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      const metadataMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => metadataMap.set(d.id, d.data() as PatientMetadata));

      // 2. Traer todos los PII en una sola petición masiva
      const qPII = query(collectionGroup(firestore, 'pii'));
      onSnapshot(qPII, (piiSnapshot) => {
        const piiMap = new Map<string, PatientPII>();
        piiSnapshot.docs.forEach(d => {
          // El padre de 'pii/identity' es 'pii', y el padre de 'pii' es el paciente
          const patientId = d.ref.parent.parent?.id;
          if (patientId) piiMap.set(patientId, d.data() as PatientPII);
        });

        // 3. Traer todos los Clinical Summaries en una sola petición masiva
        const qClinical = query(collectionGroup(firestore, 'clinical'));
        onSnapshot(qClinical, (clinicalSnapshot) => {
          const clinicalMap = new Map<string, PatientClinicalSummary>();
          clinicalSnapshot.docs.forEach(d => {
            const patientId = d.ref.parent.parent?.id;
            if (patientId) clinicalMap.set(patientId, d.data() as PatientClinicalSummary);
          });

          // 4. Mezclar todo en memoria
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

          setPatients(merged.sort((a, b) => a.nombre.localeCompare(b.nombre)));
          setLoading(false);
        });
      });
    });

    return () => unsubMetadata();
  }, [firestore, user, isUserLoading]);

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
    if (!firestore || isUserLoading || !user || !patientId) return;

    setLoading(true);
    
    const unsubMetadata = onSnapshot(doc(firestore, 'patients', patientId), async (snap) => {
      if (!snap.exists()) {
        setPatient(null);
        setLoading(false);
        return;
      }

      const metadata = snap.data() as PatientMetadata;

      const [piiSnap, clinicalSnap] = await Promise.all([
        getDoc(doc(firestore, `patients/${patientId}/pii`, 'identity')).catch(() => null),
        getDoc(doc(firestore, `patients/${patientId}/clinical`, 'summary')).catch(() => null)
      ]);

      const pii = piiSnap?.exists() ? piiSnap.data() as PatientPII : null;
      const clinical = clinicalSnap?.exists() ? clinicalSnap.data() as PatientClinicalSummary : null;

      setPatient({
        ...metadata,
        id: snap.id,
        nombre: pii?.nombre || 'Acceso Restringido',
        rut: pii?.rut || 'Acceso Restringido',
        ...clinical
      } as Patient);
      setLoading(false);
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
    
    // Consulta masiva optimizada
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
