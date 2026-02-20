'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { collection, onSnapshot, doc, query, orderBy, getDoc, getDocs } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useCollection, useDoc } from '@/firebase/firestore/use-collection';

/**
 * Hook para obtener la lista de pacientes.
 * En la nueva arquitectura, esto requiere unir los metadatos con la identidad.
 */
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    setLoading(true);
    // 1. Escuchar metadatos raíz (lista rápida)
    const q = query(collection(firestore, 'patients'), orderBy('status', 'asc'));
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const mergedList: Patient[] = [];
      
      // 2. Para cada paciente, necesitamos su identidad (Nombre) y su Resumen Clínico
      // Nota: En producción masiva, esto se optimizaría con un documento de índice o duplicación parcial.
      const promises = snapshot.docs.map(async (metadataDoc) => {
        const metadata = metadataDoc.data() as PatientMetadata;
        const patientId = metadataDoc.id;

        // Intentar obtener identidad y resumen
        const [piiDoc, clinicalDoc] = await Promise.all([
          getDoc(doc(firestore, `patients/${patientId}/pii`, 'identity')),
          getDoc(doc(firestore, `patients/${patientId}/clinical`, 'summary'))
        ]);

        const pii = piiDoc.exists() ? piiDoc.data() as PatientPII : null;
        const clinical = clinicalDoc.exists() ? clinicalDoc.data() as PatientClinicalSummary : null;

        return {
          ...metadata,
          id: patientId,
          nombre: pii?.nombre || 'Paciente sin nombre',
          rut: pii?.rut || patientId,
          ...clinical
        } as Patient;
      });

      const results = await Promise.all(promises);
      setPatients(results.sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setLoading(false);
    });

    return () => unsubscribe();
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
    
    // Escuchar cambios en tiempo real de las 3 fuentes
    const unsubMetadata = onSnapshot(doc(firestore, 'patients', patientId), async (snap) => {
      if (!snap.exists()) {
        setPatient(null);
        setLoading(false);
        return;
      }

      const metadata = snap.data() as PatientMetadata;

      // Obtener PII y Clinical (podrían fallar por permisos según el rol)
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

export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    setIsLoading(true);
    // Para tendencias globales, necesitamos leer de todos los pacientes
    // Esto requiere un índice COLLECTION_GROUP si usamos query, o leer paciente por paciente
    // Por simplicidad en esta estructura jerárquica, usaremos getDocs por paciente o un query de grupo
    const q = collection(firestore, 'patients');
    
    const unsub = onSnapshot(q, async (patientsSnap) => {
        const all: Encounter[] = [];
        const promises = patientsSnap.docs.map(async (pDoc) => {
            const eSnap = await getDocs(collection(firestore, `patients/${pDoc.id}/encounters`));
            return eSnap.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
        });
        const results = await Promise.all(promises);
        results.forEach(batch => all.push(...batch));
        setEncounters(all.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime()));
        setIsLoading(false);
    });

    return () => unsub();
  }, [firestore, user, isUserLoading]);

  return { encounters, isLoading, error: null };
}