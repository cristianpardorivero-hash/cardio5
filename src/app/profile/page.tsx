"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth, useUser, useFirestore, useDoc } from "@/firebase";
import { updatePassword, updateProfile } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "next-themes";
import { Loader2, Moon, Sun, Monitor, Lock, UserCircle, BrainCircuit, Sparkles, Save } from "lucide-react";
import { useUserProfile } from "@/hooks/use-user-profile";

const passwordSchema = z.object({
  newPassword: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
  confirmPassword: z.string().min(6),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Las contraseñas no coinciden.",
  path: ["confirmPassword"],
});

const profileSchema = z.object({
  displayName: z.string().min(3, "El nombre es muy corto."),
});

const aiPromptSchema = z.object({
  reportPrompt: z.string().min(10, "El prompt es demasiado corto."),
});

const DEFAULT_PROMPT = `Eres un experto consultor en Salud Pública y especialista en el Programa de Salud Cardiovascular (PSCV) de Chile.
Tu tarea es analizar el resumen de datos proporcionado y generar un informe estratégico de alto nivel.

Debes basar tus análisis y recomendaciones estrictamente en:
1. Orientaciones Técnicas del PSCV Chile (MINSAL).
2. Protocolo HEARTS.
3. Metas de compensación vigentes (PA < 140/90 o < 150/90 según edad; HbA1c < 7% o < 8% según edad).

Resumen de Datos:
{{{statsSummary}}}

Genera un informe con los siguientes puntos:
- Resumen ejecutivo: Visión general del estado del centro.
- Análisis clínico: Interpretación de los porcentajes de compensación actuales.
- Comportamiento de población: Análisis de adherencia y vigencia de exámenes (ECG, RAC, Fondo de Ojo).
- Recomendaciones: 5-7 acciones concretas para mejorar los indicadores.
- Alertas críticas: Identifica grupos de riesgo o indicadores fuera de norma.

La respuesta debe ser profesional, técnica y en español.`;

export default function ProfilePage() {
  const { user } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const { profile, isAdmin } = useUserProfile();
  
  const [isUpdatingProfile, setIsUpdatingProfile] = React.useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);
  const [isUpdatingPrompt, setIsUpdatingPrompt] = React.useState(false);

  // Carga de configuración de IA (Solo si es admin)
  const aiConfigRef = React.useMemo(() => 
    firestore ? doc(firestore, "settings", "aiConfig") : null, 
  [firestore]);
  
  const { data: aiConfig, isLoading: isLoadingAI } = useDoc(isAdmin ? aiConfigRef : null);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: profile?.displayName || user?.displayName || "",
    },
  });

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const aiPromptForm = useForm<z.infer<typeof aiPromptSchema>>({
    resolver: zodResolver(aiPromptSchema),
    defaultValues: {
      reportPrompt: aiConfig?.reportPrompt || DEFAULT_PROMPT,
    },
  });

  // Actualizar valores cuando cargue el perfil o la config de IA
  React.useEffect(() => {
    if (profile?.displayName) {
      profileForm.setValue("displayName", profile.displayName);
    }
  }, [profile, profileForm]);

  React.useEffect(() => {
    if (aiConfig?.reportPrompt) {
      aiPromptForm.setValue("reportPrompt", aiConfig.reportPrompt);
    }
  }, [aiConfig, aiPromptForm]);

  const onUpdateProfile = async (data: z.infer<typeof profileSchema>) => {
    if (!user || !auth.currentUser || !firestore) return;
    setIsUpdatingProfile(true);
    try {
      await updateProfile(auth.currentUser, { displayName: data.displayName });
      await setDoc(doc(firestore, "users", user.uid), { 
        displayName: data.displayName,
        uid: user.uid,
        email: user.email
      }, { merge: true });
      
      toast({ title: "Perfil actualizado", description: "Tu nombre ha sido cambiado correctamente." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const onUpdatePassword = async (data: z.infer<typeof passwordSchema>) => {
    if (!auth.currentUser) return;
    setIsUpdatingPassword(true);
    try {
      await updatePassword(auth.currentUser, data.newPassword);
      toast({ title: "Contraseña actualizada", description: "Tu clave ha sido cambiada con éxito." });
      passwordForm.reset();
    } catch (error: any) {
      toast({ 
        variant: "destructive", 
        title: "Error de seguridad", 
        description: "Para cambiar la contraseña, debes haber iniciado sesión recientemente. Intenta cerrar sesión y volver a entrar." 
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const onUpdatePrompt = async (data: z.infer<typeof aiPromptSchema>) => {
    if (!firestore || !isAdmin) return;
    setIsUpdatingPrompt(true);
    try {
      await setDoc(doc(firestore, "settings", "aiConfig"), {
        reportPrompt: data.reportPrompt,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      toast({ title: "Prompt actualizado", description: "Las instrucciones de la IA han sido actualizadas correctamente." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsUpdatingPrompt(false);
    }
  };

  const resetPrompt = () => {
    aiPromptForm.setValue("reportPrompt", DEFAULT_PROMPT);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20">
      <PageHeader 
        title="Mi Perfil y Configuración" 
        description="Gestione sus datos personales, seguridad y preferencias estratégicas del sistema."
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-8">
          {/* Datos Personales */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-primary" />
                Información Personal
              </CardTitle>
              <CardDescription>Su nombre visible en el sistema.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...profileForm}>
                <form onSubmit={profileForm.handleSubmit(onUpdateProfile)} className="space-y-4">
                  <FormField
                    control={profileForm.control}
                    name="displayName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre Completo</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Ej: Dr. Juan Pérez" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Correo electrónico:</p>
                    <p className="text-sm font-medium">{user?.email}</p>
                  </div>
                   <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Rol en el sistema:</p>
                    <p className="text-sm font-bold uppercase tracking-widest text-primary">
                      {profile?.role === 'admin' ? 'Administrador' : 'Clínico'}
                    </p>
                  </div>
                  <Button type="submit" disabled={isUpdatingProfile} className="w-full">
                    {isUpdatingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Guardar Cambios
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Seguridad */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-destructive" />
                Seguridad de la Cuenta
              </CardTitle>
              <CardDescription>Cambie su contraseña de acceso periódicamente.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...passwordForm}>
                <form onSubmit={passwordForm.handleSubmit(onUpdatePassword)} className="space-y-4">
                  <FormField
                    control={passwordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nueva Contraseña</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirmar Contraseña</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" disabled={isUpdatingPassword} variant="outline" className="w-full border-destructive/20 text-destructive hover:bg-destructive hover:text-destructive-foreground">
                    {isUpdatingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Actualizar Contraseña
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Modo Oscuro */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                Apariencia de la Aplicación
              </CardTitle>
              <CardDescription>Elija el tema visual que prefiera.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 p-1 bg-muted rounded-lg">
                <Button 
                  variant={theme === "light" ? "default" : "ghost"} 
                  className="flex-1 gap-2 h-8 text-xs" 
                  onClick={() => setTheme("light")}
                >
                  <Sun className="h-3 w-3" /> Claro
                </Button>
                <Button 
                  variant={theme === "dark" ? "default" : "ghost"} 
                  className="flex-1 gap-2 h-8 text-xs" 
                  onClick={() => setTheme("dark")}
                >
                  <Moon className="h-3 w-3" /> Oscuro
                </Button>
                <Button 
                  variant={theme === "system" ? "default" : "ghost"} 
                  className="flex-1 gap-2 h-8 text-xs" 
                  onClick={() => setTheme("system")}
                >
                  <Monitor className="h-3 w-3" /> Sistema
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          {/* Configuración de IA (Solo Admins) */}
          {isAdmin && (
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-primary/5">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-primary">
                    <BrainCircuit className="h-5 w-5" />
                    Configuración de Análisis IA
                  </CardTitle>
                  <Badge variant="outline" className="bg-white text-[10px] font-black uppercase tracking-tighter">Admin Panel</Badge>
                </div>
                <CardDescription>
                  Personalice el comportamiento y enfoque del consultor virtual PSCV.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <Form {...aiPromptForm}>
                  <form onSubmit={aiPromptForm.handleSubmit(onUpdatePrompt)} className="space-y-6">
                    <FormField
                      control={aiPromptForm.control}
                      name="reportPrompt"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between mb-2">
                            <FormLabel className="font-bold text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                              <Sparkles className="h-3 w-3" /> Prompt del Informe Estratégico
                            </FormLabel>
                            <Button 
                              type="button" 
                              variant="link" 
                              size="sm" 
                              onClick={resetPrompt}
                              className="h-auto p-0 text-[10px] text-destructive uppercase font-black"
                            >
                              Restablecer Original
                            </Button>
                          </div>
                          <FormControl>
                            <Textarea 
                              {...field} 
                              className="font-mono text-xs h-[450px] bg-slate-50 dark:bg-slate-900 border-2 resize-none focus-visible:ring-primary/20"
                              placeholder="Escriba las instrucciones para la IA..."
                            />
                          </FormControl>
                          <FormDescription className="text-[10px] italic leading-tight">
                            Use <strong>{"{{{statsSummary}}}"}</strong> como marcador donde la IA debe insertar los datos estadísticos procesados del centro. No elimine este marcador si desea que la IA reciba la información del programa.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" disabled={isUpdatingPrompt} className="w-full font-black uppercase tracking-[0.2em] shadow-xl group">
                      {isUpdatingPrompt ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-2 h-4 w-4 group-hover:scale-110 transition-transform" />
                      )}
                      {isUpdatingPrompt ? "Sincronizando..." : "Actualizar Motor de IA"}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          )}
          
          {!isAdmin && (
            <div className="flex flex-col items-center justify-center h-full p-12 text-center border-2 border-dashed rounded-2xl bg-muted/20">
                <BrainCircuit className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <h3 className="font-bold text-muted-foreground">Opciones Avanzadas de IA</h3>
                <p className="text-xs text-muted-foreground/60 max-w-[250px] mx-auto mt-2">
                  La personalización del motor de análisis está reservada únicamente para administradores del sistema.
                </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
