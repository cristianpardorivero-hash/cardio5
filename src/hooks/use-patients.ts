'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { collection, onSnapshot, doc, getDocs, query, orderBy, where, DocumentData, CollectionReference } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { Patient, Encounter } from '@/lib/types';
import { patientSchema, encounterSchema } from '@/lib/schemas';
import { useCollection, useDoc } from '@/firebase/firestore/use-collection'; // Asumo que use-collection puede manejar subcolecciones

// Hook para obtener la lista de resúmenes de pacientes
export function useFetchPatients() {
  const firestore = useFirestore();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  const q = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'patients'), orderBy('nombre', 'asc'));
  }, [firestore]);

  const { data, isLoading } = useCollection<Patient>(q);

  useEffect(() => {
    setLoading(isLoading);
    if (data) {
      setPatients(data);
    }
  }, [data, isLoading]);

  const refetch = useCallback(() => {
    // La naturaleza en tiempo real de useCollection hace que el refetch sea automático,
    // pero podemos mantener esta función por si se necesita una recarga manual en el futuro.
  }, []);

  return { patients, loading, refetch };
}

// Hook para obtener el resumen de un único paciente
export function usePatient(patientId?: string) {
    const firestore = useFirestore();
    
    const docRef = useMemo(() => {
        if (!firestore || !patientId) return null;
        return doc(firestore, 'patients', patientId);
    }, [firestore, patientId]);

    const { data, isLoading, error } = useDoc<Patient>(docRef);

    return { patient: data, loading: isLoading, error };
}


// Hook para obtener el historial de controles (encounters) de un paciente
export function usePatientEncounters(patientId?: string) {
    const firestore = useFirestore();

    const collectionRef = useMemo(() => {
        if (!firestore || !patientId) return null;
        return query(
            collection(firestore, `patients/${patientId}/encounters`),
            orderBy('fechaAtencion', 'desc')
        );
    }, [firestore, patientId]);
    
    const { data, isLoading, error } = useCollection<Encounter>(collectionRef);
    
    return { encounters: data, loading: isLoading, error };
}
