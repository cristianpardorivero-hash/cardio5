'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { ClinicalRules } from '@/lib/types';

type ClinicalRulesContextType = {
  rules: ClinicalRules | null;
  loading: boolean;
};

const ClinicalRulesContext = createContext<ClinicalRulesContextType | undefined>(undefined);

const DEFAULT_RULES: ClinicalRules = {
  version: 1,
  metasHTA: {
    menor80: { pas: 140, pad: 90 },
    mayorIgual80: { pas: 150, pad: 90 },
  },
  metasDM2: {
    menor80: { hba1c: 7.0 },
    mayorIgual80: { hba1c: 8.0 },
    vigenciaMeses: 12,
  },
  metasLDL: {
    bajoModerado: 100,
    altoMuyAlto: 70,
  },
  vigencias: {
    ecgMeses: 12,
    racMeses: 12,
    fondoOjoMeses: 12,
    ventanaProximoVencerDias: 30,
  },
  frecuenciaCitasMeses: {
    Bajo: 12,
    Medio: 6,
    Alto: 3,
    MuyAlto: 3,
  },
  updatedAt: new Date(),
};


export function ClinicalRulesProvider({ children }: { children: React.ReactNode }) {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [rules, setRules] = useState<ClinicalRules | null>(null);
  const [rulesLoading, setRulesLoading] = useState(true);

  useEffect(() => {
    if (!firestore || !user) {
      if (!isUserLoading) {
        setRules(DEFAULT_RULES);
        setRulesLoading(false);
      }
      return;
    }

    setRulesLoading(true);
    const rulesDocRef = doc(firestore, 'rulesConfig', 'v1');

    const unsubscribe = onSnapshot(rulesDocRef, 
      (docSnap) => {
        if (docSnap.exists()) {
          setRules(docSnap.data() as ClinicalRules);
        } else {
          console.warn("No se encontraron reglas clínicas en Firestore. Usando valores por defecto.");
          setRules(DEFAULT_RULES);
        }
        setRulesLoading(false);
      },
      (error) => {
        console.error("Error al cargar reglas clínicas:", error);
        setRules(DEFAULT_RULES);
        setRulesLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore, user, isUserLoading]);

  const value = useMemo(() => ({
    rules,
    loading: isUserLoading || rulesLoading,
  }), [rules, isUserLoading, rulesLoading]);

  return (
    <ClinicalRulesContext.Provider value={value}>
      {children}
    </ClinicalRulesContext.Provider>
  );
}

export function useClinicalRules() {
  const context = useContext(ClinicalRulesContext);
  if (context === undefined) {
    throw new Error('useClinicalRules must be used within a ClinicalRulesProvider');
  }
  return context;
}
