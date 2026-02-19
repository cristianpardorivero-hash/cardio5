
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MainNav } from "@/components/layout/main-nav";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Stethoscope, UserCircle2, LogOut, Shield, ShieldCheck } from "lucide-react";
import { Button } from "../ui/button";
import { useAuth, useUser } from "@/firebase";
import { signOut } from "firebase/auth";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUserProfile } from "@/hooks/use-user-profile";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { profile } = useUserProfile();
  const auth = useAuth();
  const router = useRouter();

  // Prevenir error de hidratación asegurando que el contenido sea consistente
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push('/login');
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  if (!mounted) {
    return null;
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="p-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-8 w-8 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">PSCV HCUREPTO</h1>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <MainNav />
        </SidebarContent>
        <SidebarFooter className="p-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="w-full justify-start gap-2 px-2 text-left h-auto">
                <UserCircle2 className="h-8 w-8" />
                <div className="flex flex-col items-start overflow-hidden">
                  <span className="text-sm font-medium leading-tight">
                    {profile?.displayName || user?.displayName || user?.email || 'Mi Perfil'}
                  </span>
                  <div className="flex items-center gap-1 mt-0.5">
                    {profile?.role === 'admin' ? (
                        <ShieldCheck className="h-2.5 w-2.5 text-primary" />
                    ) : (
                        <Shield className="h-2.5 w-2.5 text-muted-foreground" />
                    )}
                    <span className="text-[10px] text-muted-foreground uppercase font-black tracking-tighter">
                        {profile?.role === 'admin' ? 'Administrador' : 'Clínico'}
                    </span>
                  </div>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 mb-2" side="top" align="start">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">Sesión iniciada como</p>
                  <p className="text-xs leading-none text-muted-foreground truncate">
                    {user ? user.email || "Usuario Anónimo" : "Invitado"}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="cursor-pointer">
                <LogOut className="mr-2 h-4 w-4" />
                <span>Cerrar sesión</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background/80 px-6 backdrop-blur-sm">
          <SidebarTrigger className="md:hidden" />
          <div className="flex items-center gap-4">
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
