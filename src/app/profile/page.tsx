
"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth, useUser, useFirestore } from "@/firebase";
import { updatePassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useTheme } from "next-themes";
import { Loader2, Moon, Sun, Monitor, Lock, UserCircle } from "lucide-react";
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

export default function ProfilePage() {
  const { user } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const { profile } = useUserProfile();
  
  const [isUpdatingProfile, setIsUpdatingProfile] = React.useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);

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

  // Actualizar valores cuando cargue el perfil
  React.useEffect(() => {
    if (profile?.displayName) {
      profileForm.setValue("displayName", profile.displayName);
    }
  }, [profile, profileForm]);

  const onUpdateProfile = async (data: z.infer<typeof profileSchema>) => {
    if (!user || !auth.currentUser || !firestore) return;
    setIsUpdatingProfile(true);
    try {
      await updateProfile(auth.currentUser, { displayName: data.displayName });
      // Usamos setDoc con merge: true para crear el documento si no existe o actualizarlo si ya existe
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

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <PageHeader 
        title="Mi Perfil y Configuración" 
        description="Gestione sus datos personales, seguridad y preferencias de la aplicación."
      />

      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-8">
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

          {/* Modo Oscuro */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                Apariencia de la Aplicación
              </CardTitle>
              <CardDescription>Elija el tema visual que prefiera para trabajar.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 p-1 bg-muted rounded-lg">
                <Button 
                  variant={theme === "light" ? "default" : "ghost"} 
                  className="flex-1 gap-2" 
                  onClick={() => setTheme("light")}
                >
                  <Sun className="h-4 w-4" /> Claro
                </Button>
                <Button 
                  variant={theme === "dark" ? "default" : "ghost"} 
                  className="flex-1 gap-2" 
                  onClick={() => setTheme("dark")}
                >
                  <Moon className="h-4 w-4" /> Oscuro
                </Button>
                <Button 
                  variant={theme === "system" ? "default" : "ghost"} 
                  className="flex-1 gap-2" 
                  onClick={() => setTheme("system")}
                >
                  <Monitor className="h-4 w-4" /> Sistema
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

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
      </div>
    </div>
  );
}
