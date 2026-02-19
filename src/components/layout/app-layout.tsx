
"use client";

import * as React from "react";
import { usePathname, useRouter } from 'next/navigation';
import { AppShell } from "@/components/layout/app-shell";
import { PatientsProvider } from "@/contexts/patients-context";
import { ClinicalRulesProvider } from "@/contexts/clinical-rules-context";
import { useUser } from "@/firebase";
import { Loader2 } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  
  const isAuthPage = pathname === '/login' || pathname === '/signup';

  React.useEffect(() => {
    // Si no está cargando, no hay usuario y no estamos en una página de auth, redirigir al login
    if (!isUserLoading && !user && !isAuthPage) {
      router.push('/login');
    }
  }, [user, isUserLoading, isAuthPage, router]);

  // Si es una página de autenticación (Login/Signup), renderizar sin guardias ni providers clínicos
  if (isAuthPage) {
    return <>{children}</>;
  }

  // Mientras se verifica el estado de autenticación de Firebase
  if (isUserLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">
            Verificando sesión segura...
          </p>
        </div>
      </div>
    );
  }

  // Si no hay usuario y no es página de login, no renderizar nada mientras ocurre la redirección
  if (!user) {
    return null;
  }

  // Si hay usuario, renderizar la aplicación con todos sus contextos y el AppShell
  return (
    <ClinicalRulesProvider>
      <PatientsProvider>
        <AppShell>{children}</AppShell>
      </PatientsProvider>
    </ClinicalRulesProvider>
  );
}
