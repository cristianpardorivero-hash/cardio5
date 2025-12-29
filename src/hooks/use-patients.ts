'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot, doc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { Patient } from '@/lib/types';
import { patientSchema } from '@/lib/schemas';

export function usePatients() {
  const firestore = useFirestore();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPatients = useCallback(() => {
    setLoading(true);
    const unsubscribe = onSnapshot(collection(firestore, 'patients'), 
      (querySnapshot) => {
        const patientsData = querySnapshot.docs.map(doc => {
          const data = doc.data();
          // The document ID from firestore is the source of truth
          const parseResult = patientSchema.safeParse({ ...data, id: doc.id });
          if (parseResult.success) {
            return parseResult.data;
          }
          console.warn('Invalid patient data from Firestore:', parseResult.error.flatten());
          return null;
        });
        setPatients(patientsData.filter((p): p is Patient => p !== null));
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching patients:", error);
        setLoading(false);
      }
    );
     return unsubscribe;
  }, [firestore]);


  useEffect(() => {
    const unsubscribe = fetchPatients();
    
    const handleStorageChange = () => {
      fetchPatients();
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [fetchPatients]);

  return { patients, loading };
}

export function usePatient(id: string) {
  const firestore = useFirestore();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
        setLoading(false);
        return;
    };
    
    const docRef = doc(firestore, 'patients', id);
    const unsubscribe = onSnapshot(docRef, 
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const parseResult = patientSchema.safeParse({ ...data, id: docSnap.id });
          if (parseResult.success) {
            setPatient(parseResult.data);
          } else {
            console.warn('Invalid patient data from Firestore:', parseResult.error.flatten());
            setPatient(null);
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
