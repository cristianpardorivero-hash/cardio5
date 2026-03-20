import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { FirebaseClientProvider } from "@/firebase/client-provider";
import { AppLayout } from "@/components/layout/app-layout";
import { ThemeProvider } from "@/components/theme-provider";

// Importación de los Contextos (Asegúrate de que estas rutas sean correctas en tu proyecto)
import { PatientsProvider } from "@/contexts/patients-context";
import { ClinicalRulesProvider } from "@/contexts/clinical-rules-context";

const fontOutfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "PSCV HCUREPTO",
  description: "Sistema de seguimiento y análisis del Programa de Salud Cardiovascular",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={cn("font-body antialiased selection:bg-primary/20", fontOutfit.variable)}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <FirebaseClientProvider>
            {/* Primero inyectamos los datos de los pacientes */}
            <PatientsProvider>
              {/* Luego las reglas clínicas que dependen de esos pacientes */}
              <ClinicalRulesProvider>
                <AppLayout>
                  {children}
                </AppLayout>
              </ClinicalRulesProvider>
            </PatientsProvider>
          </FirebaseClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}