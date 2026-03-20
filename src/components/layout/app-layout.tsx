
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
        {/* Premium Mesh Gradient Background */}
        <div className="fixed inset-0 -z-10 bg-background overflow-hidden pointer-events-none">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 blur-[100px] rounded-full mix-blend-multiply dark:mix-blend-screen motion-safe:animate-pulse" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[100px] rounded-full mix-blend-multiply dark:mix-blend-screen motion-safe:animate-pulse" />
            <div className="absolute top-[40%] right-[20%] w-[30%] h-[30%] bg-purple-500/10 blur-[100px] rounded-full mix-blend-multiply dark:mix-blend-screen motion-safe:animate-pulse" />
        </div>
        <AppShell>{children}</AppShell>
      </PatientsProvider>
    </ClinicalRulesProvider>
  );
}
