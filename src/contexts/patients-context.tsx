'use client';

import * as React from 'react';
import type { Patient } from '@/lib/types';
import { useFetchPatients } from '@/hooks/use-patients';

type PatientsContextType = {
  patients: Patient[];
  loading: boolean;
  refetchPatients: () => void;
};

const PatientsContext = React.createContext<PatientsContextType | undefined>(undefined);

export function PatientsProvider({ children }: { children: React.ReactNode }) {
  const { patients, loading, refetch } = useFetchPatients();

  const value = React.useMemo(() => ({
    patients,
    loading,
    refetchPatients: refetch,
  }), [patients, loading, refetch]);

  return (
    <PatientsContext.Provider value={value}>
      {children}
    </PatientsContext.Provider>
  );
}

export function usePatientsContext() {
  const context = React.useContext(PatientsContext);
  if (context === undefined) {
    throw new Error('usePatientsContext must be used within a PatientsProvider');
  }
  return context;
}
