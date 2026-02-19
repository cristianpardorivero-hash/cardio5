'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { collection, onSnapshot, doc, getDocs, query, orderBy, where, DocumentData, CollectionReference, collectionGroup } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter } from '@/lib/types';
import { patientSchema, encounterSchema } from '@/lib/schemas';
import { useCollection, useDoc } from '@/firebase/firestore/use-collection';

// Hook para obtener la lista de resúmenes de pacientes
export function useFetchPatients() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  
  const q = useMemo(() => {
    if (!firestore || isUserLoading || !user) return null;
    return query(collection(firestore, 'patients'), orderBy('nombre', 'asc'));
  }, [firestore, user, isUserLoading]);

  const { data: patients, isLoading: collectionLoading } = useCollection<Patient>(q);

  const loading = isUserLoading || (!!user && collectionLoading);

  const refetch = useCallback(() => {
    // La naturaleza en tiempo real de useCollection hace que el refetch sea automático
  }, []);

  return { patients: patients || [], loading, refetch };
}

// Hook para obtener el resumen de un único paciente
export function usePatient(patientId?: string) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    
    const docRef = useMemo(() => {
        if (!firestore || isUserLoading || !user || !patientId) return null;
        return doc(firestore, 'patients', patientId);
    }, [firestore, patientId, user, isUserLoading]);

    const { data, isLoading: docLoading, error } = useDoc<Patient>(docRef);
    const loading = isUserLoading || (!!user && docLoading);

    return { patient: data, loading, error };
}


// Hook para obtener el historial de controles (encounters) de un paciente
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

// Hook para obtener TODOS los controles de TODOS los pacientes (usado para tendencias globales)
export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();

  const encountersQuery = useMemo(() => {
    if (!firestore || isUserLoading || !user) return null;
    // Eliminamos el orderBy para evitar el requisito de índice COLLECTION_GROUP_DESC
    return collectionGroup(firestore, 'encounters');
  }, [firestore, user, isUserLoading]);

  const { data, isLoading, error } = useCollection<Encounter>(encountersQuery);

  // Ordenamos en el cliente para evitar el error de índice de Firestore
  const sortedData = useMemo(() => {
    if (!data) return [];
    return [...data].sort((a, b) => {
        const dateA = new Date(a.fechaAtencion || 0).getTime();
        const dateB = new Date(b.fechaAtencion || 0).getTime();
        return dateB - dateA;
    });
  }, [data]);

  return { encounters: sortedData, isLoading: isUserLoading || isLoading, error };
}
