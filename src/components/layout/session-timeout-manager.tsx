"use client";

import { useEffect, useRef, useState } from "react";
import { getAuth, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ShieldAlert } from "lucide-react";

// Inactividad base: 15 Minutos
const TIMEOUT_MS = 15 * 60 * 1000;
// Aviso preventivo: 30 Segundos antes del cierre
const WARNING_MS = 30 * 1000;

export function SessionTimeoutManager() {
  const router = useRouter();
  const [showWarning, setShowWarning] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const warningRef = useRef<NodeJS.Timeout | null>(null);

  const logout = async () => {
    try {
      const auth = getAuth();
      if (auth.currentUser) {
        await signOut(auth);
        router.push("/login?reason=timeout");
      }
    } catch (error) {
      console.error("Error signing out after timeout", error);
    }
  };

  const resetTimer = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    
    if (showWarning) {
      setShowWarning(false);
    }

    warningRef.current = setTimeout(() => {
      setShowWarning(true);
    }, TIMEOUT_MS - WARNING_MS);

    timeoutRef.current = setTimeout(logout, TIMEOUT_MS);
  };

  useEffect(() => {
    const auth = getAuth();
    // Solo monitorear si hay alguien activo en memoria
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        resetTimer();
        window.addEventListener("mousemove", resetTimer);
        window.addEventListener("mousedown", resetTimer);
        window.addEventListener("keydown", resetTimer);
        window.addEventListener("touchstart", resetTimer);
      } else {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (warningRef.current) clearTimeout(warningRef.current);
        window.removeEventListener("mousemove", resetTimer);
        window.removeEventListener("mousedown", resetTimer);
        window.removeEventListener("keydown", resetTimer);
        window.removeEventListener("touchstart", resetTimer);
      }
    });

    return () => {
      unsubscribe();
      window.removeEventListener("mousemove", resetTimer);
      window.removeEventListener("mousedown", resetTimer);
      window.removeEventListener("keydown", resetTimer);
      window.removeEventListener("touchstart", resetTimer);
    };
  }, [showWarning]);

  return (
    <AlertDialog open={showWarning} onOpenChange={setShowWarning}>
      <AlertDialogContent className="border-red-500 bg-red-50 dark:bg-red-950">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-5 w-5" />
            Control de Inactividad Médica
          </AlertDialogTitle>
          <AlertDialogDescription className="text-red-700/80 dark:text-red-300">
            Por protocolos de ciberseguridad, tu sesión se cerrará automáticamente en 30 segundos por inactividad. ¿Sigues ahí?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={logout}>Cerrar Sesión</AlertDialogCancel>
          <AlertDialogAction onClick={resetTimer} className="bg-red-600 hover:bg-red-700">Mantener Abierta</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
