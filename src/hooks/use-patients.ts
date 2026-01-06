'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot, doc, getDocs, query, orderBy } from 'firebase/firestore';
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
      const q = query(collection(firestore, 'basedatos'), orderBy('nombre'));
      const querySnapshot = await getDocs(q);
      const patientsData = querySnapshot.docs.map(doc => {
        const data = doc.data();
        // Use a more permissive approach to handle data variations
        const parseResult = patientSchema.safeParse({ ...data, id: doc.id });
        if (parseResult.success) {
          return parseResult.data;
        }
        // If validation fails, log it, but still return the raw data
        // to ensure it's displayed in the UI.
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


export function usePatient(id: string) {
  const firestore = useFirestore();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !firestore) {
        setLoading(false);
        return;
    };
    
    const docRef = doc(firestore, 'basedatos', id);
    const unsubscribe = onSnapshot(docRef, 
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const parseResult = patientSchema.safeParse({ ...data, id: docSnap.id });
          if (parseResult.success) {
            setPatient(parseResult.data);
          } else {
            console.warn('Invalid patient data from Firestore, but displaying anyway:', parseResult.error.flatten());
            setPatient({ ...data, id: docSnap.id } as Patient);
          }
        } else {
          setPatient(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching patient:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore, id]);

  return { patient, loading };
}
