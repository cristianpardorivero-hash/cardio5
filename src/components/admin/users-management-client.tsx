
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
import { UserPlus, Trash2, Mail, Shield, ShieldCheck, Loader2 } from "lucide-react";
import { AddUserDialog } from "./add-user-dialog";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export function UsersManagementClient() {
  const [isAddUserOpen, setIsAddUserOpen] = React.useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const usersQuery = React.useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "users"), orderBy("createdAt", "desc"));
  }, [firestore]);

  const { data: users, isLoading } = useCollection<UserProfile>(usersQuery);

  const handleDeleteUser = async (userId: string) => {
    if (!firestore) return;
    try {
      await deleteDoc(doc(firestore, "users", userId));
      toast({ title: "Usuario eliminado", description: "El registro del usuario ha sido borrado de Firestore." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  return (
    <>
      <PageHeader
        title="Gestión de Usuarios"
        description="Administre los accesos y roles del equipo de salud PSCV."
      >
        <Button onClick={() => setIsAddUserOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Nuevo Usuario
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Fecha Creación</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Loader2 className="h-4 w-4 animate-spin" /></TableCell>
                    <TableCell colSpan={4}>Cargando usuarios...</TableCell>
                  </TableRow>
                ))
              ) : users && users.length > 0 ? (
                users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-bold">{u.displayName || 'Sin Nombre'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        {u.email}
                      </div>
                    </TableCell>
                    <TableCell>
                      {u.role === 'admin' ? (
                        <Badge className="bg-primary text-primary-foreground">
                          <ShieldCheck className="mr-1 h-3 w-3" /> Admin
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Shield className="mr-1 h-3 w-3" /> Clínico
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                        {u.createdAt ? format(new Date(u.createdAt), "dd/MM/yyyy HH:mm") : "N/A"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteUser(u.id)} className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No hay usuarios registrados aparte del administrador actual.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AddUserDialog isOpen={isAddUserOpen} onOpenChange={setIsAddUserOpen} />
    </>
  );
}
