'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, query, orderBy, getDoc, collectionGroup, type DocumentData, FirestoreError } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Patient, Encounter, PatientPII, PatientClinicalSummary, PatientMetadata } from '@/lib/types';
import { useCollection } from '@/firebase/firestore/use-collection';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useUserProfile } from '@/hooks/use-user-profile';

/**
 * Hook para obtener la lista de pacientes de forma eficiente.
 * Soporta carga parcial si el usuario no tiene permisos para ciertos segmentos (ej: clínico).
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

    // 1. Listener para Metadatos Raíz (Acceso para todos)
    const qMetadata = query(collection(firestore, 'patients'), orderBy('status', 'asc'));
    const unsubMetadata = onSnapshot(qMetadata, (snapshot) => {
      const newMap = new Map<string, PatientMetadata>();
      snapshot.docs.forEach(d => newMap.set(d.id, d.data() as PatientMetadata));
      setMetadataMap(newMap);
      setLoadingStates(prev => ({ ...prev, meta: false }));
    }, (err) => {
      console.warn("Error fetching metadata:", err);
      setLoadingStates(prev => ({ ...prev, meta: false }));
    });

    // 2. Listener para PII (Identidad - Acceso para todos con rol registrado)
    const qPII = query(collectionGroup(firestore, 'pii'));
    const unsubPII = onSnapshot(qPII, (snapshot) => {
      const newMap = new Map<string, PatientPII>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) newMap.set(patientId, d.data() as PatientPII);
      });
      setPiiMap(newMap);
      setLoadingStates(prev => ({ ...prev, pii: false }));
    }, (err) => {
      console.info("Acceso a identidad limitado por reglas de seguridad.");
      setLoadingStates(prev => ({ ...prev, pii: false }));
    });

    // 3. Listener para Resúmenes Clínicos (Solo Clínicos/Admins)
    const qClinical = query(collectionGroup(firestore, 'clinical'));
    const unsubClinical = onSnapshot(qClinical, (snapshot) => {
      const newMap = new Map<string, PatientClinicalSummary>();
      snapshot.docs.forEach(d => {
        const patientId = d.ref.parent.parent?.id;
        if (patientId) clinicalMap.set(patientId, d.data() as PatientClinicalSummary);
      });
      setClinicalMap(newMap);
      setLoadingStates(prev => ({ ...prev, clinical: false }));
    }, (err: FirestoreError) => {
      console.info("Acceso clínico restringido para este usuario.");
      setLoadingStates(prev => ({ ...prev, clinical: false }));
    });

    return () => {
      unsubMetadata();
      unsubPII();
      unsubClinical();
    };
  }, [firestore, user, isUserLoading]);

  const patients = useMemo(() => {
    const merged: Patient[] = Array.from(metadataMap.values()).map(meta => {
      const pii = piiMap.get(meta.id);
      const clinical = clinicalMap.get(meta.id);
      return {
        ...meta,
        nombre: pii?.nombre || 'Acceso Restringido',
        rut: pii?.rut || 'N/A',
        ...clinical
      } as Patient;
    });
    return merged.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [metadataMap, piiMap, clinicalMap]);

  const loading = loadingStates.meta || loadingStates.pii || loadingStates.clinical;

  return { patients, loading, refetch: () => {} };
}

/**
 * Hook para obtener un paciente completo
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
    
    const unsubMetadata = onSnapshot(doc(firestore, 'patients', patientId), async (snap) => {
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

        const pii = piiSnap?.exists() ? piiSnap.data() as PatientPII : null;
        const clinical = clinicalSnap?.exists() ? clinicalSnap.data() as PatientClinicalSummary : null;

        setPatient({
          ...metadata,
          id: snap.id,
          nombre: pii?.nombre || 'Acceso Restringido',
          rut: pii?.rut || 'Acceso Restringido',
          ...clinical
        } as Patient);
      } catch (err) {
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
    const { isAdmin, isClinico, isLoading: profileLoading } = useUserProfile();
    
    const [encounters, setEncounters] = useState<Encounter[] | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!firestore || isUserLoading || profileLoading || !user || !patientId) {
            setLoading(isUserLoading || profileLoading);
            return;
        }

        // Si no es clínico ni admin, no intentamos cargar (Firestore denegará la petición)
        if (!isAdmin && !isClinico) {
            setEncounters([]);
            setLoading(false);
            return;
        }

        const q = query(
            collection(firestore, `patients/${patientId}/encounters`),
            orderBy('fechaAtencion', 'desc')
        );

        setLoading(true);
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const results = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
            setEncounters(results);
            setLoading(false);
        }, (err) => {
            // Error de permisos o red esperado para ciertos roles
            console.info("Acceso a atenciones restringido para este paciente.");
            setEncounters([]);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [firestore, patientId, user, isUserLoading, isAdmin, isClinico, profileLoading]);
    
    return { encounters, loading, error: null };
}

/**
 * Trae todas las atenciones mediante Collection Group
 */
export function useAllEncounters() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!firestore || isUserLoading || !user) return;

    setIsLoading(true);
    const q = query(collectionGroup(firestore, 'encounters'), orderBy('fechaAtencion', 'desc'));
    
    const unsub = onSnapshot(q, (snapshot) => {
        const all: Encounter[] = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Encounter));
        setEncounters(all);
        setIsLoading(false);
    }, (err) => {
        // Para administrativos, es normal que esto falle. No bloqueamos la UI.
        console.info("Acceso a historial de atenciones restringido.");
        setEncounters([]);
        setIsLoading(false);
    });

    return () => unsub();
  }, [firestore, user, isUserLoading]);

  return { encounters, isLoading, error: null };
}