
"use client";

import * as React from "react";
import { useCollection, useFirestore } from "@/firebase";
import { collection, query, orderBy, doc, deleteDoc } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Trash2, Mail, Shield, ShieldCheck, Loader2, Lock, Pencil, UserCog, Eye, EyeOff, ClipboardCheck } from "lucide-react";
import { AddUserDialog } from "./add-user-dialog";
import { EditUserDialog } from "./edit-user-dialog";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useUserProfile } from "@/hooks/use-user-profile";

export function UsersManagementClient() {
  const [isAddUserOpen, setIsAddUserOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<UserProfile | null>(null);
  const firestore = useFirestore();
  const { toast } = useToast();
  const { isAdmin, isLoading: isProfileLoading } = useUserProfile();

  const usersQuery = React.useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "users"), orderBy("createdAt", "desc"));
  }, [firestore]);

  const { data: users, isLoading: isCollectionLoading } = useCollection<UserProfile>(usersQuery);

  if (isProfileLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="p-4 bg-destructive/10 rounded-full">
            <Lock className="h-12 w-12 text-destructive" />
        </div>
        <h2 className="text-2xl font-bold">Acceso Restringido</h2>
        <p className="text-muted-foreground text-center max-w-md">
          No tienes permisos de administrador para gestionar los usuarios del sistema. 
          Contacta al encargado del programa si necesitas acceso.
        </p>
      </div>
    );
  }

  const handleDeleteUser = async (userId: string) => {
    if (!firestore) return;
    if (confirm("¿Está seguro de eliminar este usuario? Perderá el acceso inmediatamente.")) {
        try {
          await deleteDoc(doc(firestore, "users", userId));
          toast({ title: "Usuario eliminado", description: "El registro del usuario ha sido borrado de Firestore." });
        } catch (error: any) {
          toast({ variant: "destructive", title: "Error", description: error.message });
        }
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
        case 'admin':
            return (
                <Badge className="bg-primary text-primary-foreground font-black text-[10px] uppercase tracking-tighter">
                    <ShieldCheck className="mr-1 h-3 w-3" /> Admin
                </Badge>
            );
        case 'clinico':
            return (
                <Badge variant="secondary" className="font-black text-[10px] uppercase tracking-tighter">
                    <Shield className="mr-1 h-3 w-3" /> Clínico
                </Badge>
            );
        case 'some':
            return (
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 font-black text-[10px] uppercase tracking-tighter">
                    <UserCog className="mr-1 h-3 w-3" /> SOME
                </Badge>
            );
        default:
            return <Badge variant="outline">{role}</Badge>;
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <PageHeader
        title="Gestión de Usuarios y Roles"
        description="Defina los niveles de acceso a la información sensible del PSCV."
      >
        <Button onClick={() => setIsAddUserOpen(true)} className="font-bold">
          <UserPlus className="mr-2 h-4 w-4" />
          Nuevo Usuario
        </Button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3 mb-8">
          <RoleGuideCard 
            title="Administrador" 
            icon={ShieldCheck} 
            color="text-primary"
            bg="bg-primary/5"
            permissions={["Gestión de Usuarios", "Importación Excel", "Configuración IA", "Acceso Clínico"]}
          />
          <RoleGuideCard 
            title="Clínico" 
            icon={Shield} 
            color="text-slate-700"
            bg="bg-slate-100"
            permissions={["Fichas Clínicas", "Indicadores de Metas", "Historial de Atenciones", "Análisis IA"]}
          />
          <RoleGuideCard 
            title="SOME" 
            icon={UserCog} 
            color="text-amber-700"
            bg="bg-amber-50"
            permissions={["Identidad (Nombre/RUT)", "Gestión de Agenda", "Filtros Demográficos", "Bloqueo Clínico"]}
          />
      </div>

      <Card className="border-none shadow-xl overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest py-4 pl-6">Nombre</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest">Email</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest text-center">Rol Asignado</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest">Fecha Creación</TableHead>
                <TableHead className="text-right font-black uppercase text-[10px] tracking-widest pr-6">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isCollectionLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-6"><Loader2 className="h-4 w-4 animate-spin text-primary" /></TableCell>
                    <TableCell colSpan={4}>Cargando datos de usuarios...</TableCell>
                  </TableRow>
                ))
              ) : users && users.length > 0 ? (
                users.map((u) => (
                  <TableRow key={u.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="font-bold pl-6 py-4">{u.displayName || 'Sin Nombre'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3 w-3 text-muted-foreground opacity-50" />
                        <span className="text-sm">{u.email}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {getRoleBadge(u.role)}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs font-medium">
                        {u.createdAt ? format(new Date(u.createdAt), "dd/MM/yyyy HH:mm") : "N/A"}
                    </TableCell>
                    <TableCell className="text-right pr-6 space-x-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => setEditingUser(u)} 
                        className="h-8 w-8 text-primary hover:bg-primary/10"
                        title="Editar Usuario"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleDeleteUser(u.id)} 
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        title="Eliminar Usuario"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                    No hay usuarios registrados aparte del administrador actual.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AddUserDialog 
        isOpen={isAddUserOpen} 
        onOpenChange={setIsAddUserOpen} 
        existingEmails={users?.map(u => u.email) || []}
      />
      
      {editingUser && (
        <EditUserDialog 
            isOpen={!!editingUser} 
            onOpenChange={(open) => !open && setEditingUser(null)} 
            user={editingUser} 
        />
      )}
    </div>
  );
}

function RoleGuideCard({ title, icon: Icon, permissions, color, bg }: { title: string, icon: any, permissions: string[], color: string, bg: string }) {
    return (
        <Card className={`border-none shadow-sm ${bg}`}>
            <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${color}`} />
                    <h3 className={`font-black text-xs uppercase tracking-widest ${color}`}>{title}</h3>
                </div>
                <ul className="space-y-1.5">
                    {permissions.map((p, i) => (
                        <li key={i} className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
                            <ClipboardCheck className="h-2.5 w-2.5 opacity-40" />
                            {p}
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
