
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { Stethoscope, UserCircle2, LogOut, Shield, ShieldCheck, Settings, Moon, Sun } from "lucide-react";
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
import { useTheme } from "next-themes";
import { SessionTimeoutManager } from "@/components/layout/session-timeout-manager";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { profile } = useUserProfile();
  const auth = useAuth();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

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
    <>
      <SessionTimeoutManager />
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="p-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-8 w-8 text-primary" />
              <h1 className="text-xl font-bold tracking-tighter text-foreground">PSCV</h1>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <MainNav />
        </SidebarContent>
        <SidebarFooter className="p-4 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="w-full justify-start gap-2 px-2 text-left h-auto hover:bg-muted">
                <UserCircle2 className="h-8 w-8 text-muted-foreground" />
                <div className="flex flex-col items-start overflow-hidden">
                  <span className="text-sm font-bold leading-tight truncate w-full">
                    {profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Mi Perfil'}
                  </span>
                  <div className="flex items-center gap-1 mt-0.5">
                    {profile?.role === 'admin' ? (
                        <ShieldCheck className="h-2.5 w-2.5 text-primary" />
                    ) : (
                        <Shield className="h-2.5 w-2.5 text-muted-foreground" />
                    )}
                    <span className="text-[9px] text-muted-foreground uppercase font-black tracking-tighter">
                        {profile?.role === 'admin' ? 'Administrador' : 'Clínico'}
                    </span>
                  </div>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 mb-2" side="top" align="start">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-xs font-medium leading-none text-muted-foreground">Sesión iniciada como</p>
                  <p className="text-sm font-bold leading-none truncate">
                    {user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/profile" className="flex items-center w-full">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Configuración Perfil</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive">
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
            {/* Header content if needed */}
          </div>
        </header>
        <main className="flex-1 p-6 bg-background">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
    </>
  );
}
