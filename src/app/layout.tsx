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
    <html lang="es" className={fontOutfit.variable} suppressHydrationWarning>
      <body className="font-body antialiased selection:bg-primary/20" suppressHydrationWarning>

        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <FirebaseClientProvider>
            <AppLayout>
              {children}
            </AppLayout>
          </FirebaseClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}