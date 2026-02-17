"use client";

import * as React from "react";
import { usePathname } from 'next/navigation';
import { AppShell } from "@/components/layout/app-shell";
import { PatientsProvider } from "@/contexts/patients-context";
import { ClinicalRulesProvider } from "@/contexts/clinical-rules-context";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/signup';

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <ClinicalRulesProvider>
      <PatientsProvider>
        <AppShell>{children}</AppShell>
      </PatientsProvider>
    </ClinicalRulesProvider>
  );
}
