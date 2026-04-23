
"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useFirestore, useAuth, useFirebaseApp } from "@/firebase";
import { doc, setDoc } from "firebase/firestore";
import { createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { initializeApp, getApps } from "firebase/app";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, UserPlus, ShieldAlert, Info } from "lucide-react";

const addUserSchema = z.object({
  displayName: z.string().min(3, "El nombre debe tener al menos 3 caracteres."),
  email: z.string().email("Email inválido."),
  password: z.string().min(6, "La clave debe tener al menos 6 caracteres."),
  role: z.enum(["admin", "clinico", "some"]),
});

type AddUserFormValues = z.infer<typeof addUserSchema>;

export function AddUserDialog({ 
  isOpen, 
  onOpenChange,
  existingEmails = []
}: { 
  isOpen: boolean; 
  onOpenChange: (open: boolean) => void;
  existingEmails?: string[];
}) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const firestore = useFirestore();
  const auth = useAuth();
  const firebaseApp = useFirebaseApp();
  const { toast } = useToast();

  const form = useForm<AddUserFormValues>({
    resolver: zodResolver(addUserSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      role: "clinico",
    },
  });

  const onSubmit = async (data: AddUserFormValues) => {
    // Validar duplicado local antes de enviar a Firebase
    if (existingEmails.some(email => email.toLowerCase() === data.email.toLowerCase())) {
        toast({
            variant: "destructive",
            title: "Usuario ya existe",
            description: "Este correo ya está registrado en la lista de usuarios. Si necesita cambiar sus datos, use el botón de editar."
        });
        return;
    }

    setIsSubmitting(true);
    try {
      // 0. Instanciar una App Secundaria para esquivar el cierre de sesión
      const secondaryAppName = "SecondaryAdminApp";
      const apps = getApps();
      const existingApp = apps.find(app => app.name === secondaryAppName);
      const secondaryApp = existingApp || initializeApp(firebaseApp.options, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);

      // 1. Crear usuario en Firebase Auth usando la app secundaria
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, data.email, data.password);
      const user = userCredential.user;

      // 2. Guardar perfil en Firestore
      await setDoc(doc(firestore, "users", user.uid), {
        uid: user.uid,
        displayName: data.displayName,
        email: data.email,
        role: data.role,
        createdAt: new Date().toISOString(),
      });

      // 3. Cerrar la sesión de la cuenta secundaria para que no interfiera en la caché del navegador
      await signOut(secondaryAuth);

      toast({ title: "Éxito", description: `Usuario ${data.displayName} creado correctamente.` });
      form.reset();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error al crear usuario:", error);
      
      let errorMessage = "No se pudo completar el registro.";
      let errorTitle = "Error al crear usuario";

      if (error.code === 'auth/email-already-in-use') {
        errorTitle = "Correo ya registrado";
        errorMessage = "Este email ya está en uso en el sistema de autenticación. Si el usuario no aparece en la lista, el registro de Auth debe ser eliminado desde la consola de Firebase antes de re-crearlo.";
      } else if (error.code === 'auth/weak-password') {
        errorTitle = "Contraseña débil";
        errorMessage = "La contraseña debe tener al menos 6 caracteres.";
      } else if (error.code === 'permission-denied') {
        errorTitle = "Permiso denegado";
        errorMessage = "No tienes permisos suficientes para realizar esta acción en la base de datos.";
      }

      toast({
        variant: "destructive",
        title: errorTitle,
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Nuevo Usuario del Sistema
          </DialogTitle>
          <DialogDescription>
            Registre a un nuevo profesional definiendo su nivel de acceso a datos sensibles.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre Completo</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: Dr. Juan Pérez" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Correo Electrónico</FormLabel>
                  <FormControl>
                    <Input placeholder="usuario@hospital.cl" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Clave de Acceso temporal</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="******" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rol y Permisos</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione un rol" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="clinico">Clínico (Médico/Enfermera)</SelectItem>
                      <SelectItem value="some">SOME (Administrativo)</SelectItem>
                      <SelectItem value="admin">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription className="text-[10px] bg-slate-50 dark:bg-slate-900 p-2 rounded border border-dashed flex items-start gap-2">
                    <Info className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                    <span>
                      {field.value === 'clinico' && "Acceso total a fichas clínicas e historial médico."}
                      {field.value === 'some' && "Solo lectura de Identidad (Nombre/RUT) y Agenda. Datos médicos bloqueados."}
                      {field.value === 'admin' && "Gestión de usuarios e importación masiva de datos."}
                    </span>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crear Usuario
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
