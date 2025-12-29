'use client';

import { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { Patient } from '@/lib/types';
import { patientSchema } from '@/lib/schemas';

export function usePatients() {
  const firestore = useFirestore();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const querySnapshot = await getDocs(collection(firestore, 'patients'));
        const patientsData = querySnapshot.docs.map(doc => {
          const data = doc.data();
          // Safe parsing with Zod
          const parseResult = patientSchema.safeParse({ ...data, id: doc.id });
          if (parseResult.success) {
            return parseResult.data;
          }
          console.warn('Invalid patient data from Firestore:', parseResult.error);
          return null;
        });
        setPatients(patientsData.filter((p): p is Patient => p !== null));
      } catch (error) {
        console.error("Error fetching patients:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, [firestore]);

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
    
    const fetchPatient = async () => {
      try {
        const docRef = doc(firestore, 'patients', id);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          const parseResult = patientSchema.safeParse({ ...data, id: docSnap.id });
          if (parseResult.success) {
            setPatient(parseResult.data);
          } else {
            console.warn('Invalid patient data from Firestore:', parseResult.error);
            setPatient(null);
          }
        } else {
          setPatient(null);
        }
      } catch (error) {
        console.error("Error fetching patient:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatient();
  }, [firestore, id]);

  return { patient, loading };
}
