'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot, doc, getDocs, query, orderBy, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { Patient } from '@/lib/types';
import { patientSchema } from '@/lib/schemas';

export function useFetchPatients() {
  const firestore = useFirestore();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPatients = useCallback(async () => {
    if (!firestore) return;
    setLoading(true);
    try {
      // Ordenamos por nombre y luego por fecha para agrupar
      const q = query(collection(firestore, 'basedatos'), orderBy('nombre'), orderBy('fechaAtencion', 'desc'));
      const querySnapshot = await getDocs(q);
      const patientsData = querySnapshot.docs.map(doc => {
        const data = doc.data();
        const parseResult = patientSchema.safeParse({ ...data, id: doc.id });
        if (parseResult.success) {
          return parseResult.data;
        }
        console.warn(`Invalid patient data from Firestore (ID: ${doc.id}), but displaying anyway:`, parseResult.error.flatten());
        return { ...data, id: doc.id } as Patient;
      });
      setPatients(patientsData.filter((p): p is Patient => p !== null));
    } catch (error) {
      console.error("Error fetching patients:", error);
    } finally {
      setLoading(false);
    }
  }, [firestore]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  return { patients, loading, refetch: fetchPatients };
}


export function usePatientHistory(patientId: string) {
  const firestore = useFirestore();
  const [attentions, setAttentions] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!patientId || !firestore) {
        setLoading(false);
        return;
    };
    
    // Buscamos todas las atenciones que coincidan con el ID (RUT) del paciente
    const q = query(
        collection(firestore, 'basedatos'), 
        where("id", "==", patientId),
        orderBy('fechaAtencion', 'desc')
    );

    const unsubscribe = onSnapshot(q, 
      (querySnapshot) => {
        const attentionsData = querySnapshot.docs.map(doc => {
            const data = doc.data();
            const parseResult = patientSchema.safeParse({ ...data, docId: doc.id });
             if (parseResult.success) {
                return parseResult.data;
            }
            console.warn('Invalid attention data from Firestore, but displaying anyway:', parseResult.error.flatten());
            return { ...data, docId: doc.id } as Patient;
        });
        setAttentions(attentionsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching patient history:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore, patientId]);

  return { attentions, loading };
}
