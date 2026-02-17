"use client";

import * as React from "react";
import Link from "next/link";
import type { Patient } from "@/lib/types";
import { useFirestore } from "@/firebase";
import { collection, getDocs, writeBatch } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";
import { useToast } from "@/hooks/use-toast";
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
import { ChevronRight, Upload, Trash2, Loader2, ShieldCheck, ShieldAlert, AlertTriangle } from "lucide-react";
import { UploadDialog } from "@/components/upload/upload-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "../ui/input";

type PatientsListClientProps = {
  patients: Patient[];
};

const CompensationBadge = ({ status }: { status?: 'Compensado' | 'No Compensado' | 'Sin Datos' }) => {
  if (status === 'Compensado') {
    return <Badge variant="default" className="bg-green-600 hover:bg-green-700"><ShieldCheck className="mr-1.5 h-3.5 w-3.5" />Compensado</Badge>;
  }
  if (status === 'No Compensado') {
    return <Badge variant="destructive"><ShieldAlert className="mr-1.5 h-3.5 w-3.5" />No Compensado</Badge>;
  }
  return <Badge variant="secondary">Sin Datos</Badge>;
};

export function PatientsListClient({ patients: initialPatients }: PatientsListClientProps) {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isAlertOpen, setIsAlertOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");

  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const { toast } = useToast();

  const patients = React.useMemo(() => {
    if (!searchTerm) return initialPatients;
    const lowercasedFilter = searchTerm.toLowerCase();
    return initialPatients.filter(patient => {
        return (
            patient.nombre.toLowerCase().includes(lowercasedFilter) ||
            patient.id.includes(lowercasedFilter)
        );
    });
  }, [initialPatients, searchTerm]);

  const getRiskVariant = (
    risk?: "Bajo" | "Medio" | "Alto" | "Muy Alto"
  ): "default" | "secondary" | "destructive" => {
    switch (risk) {
      case "Alto":
      case "Muy Alto":
        return "destructive";
      case "Medio":
        return "secondary";
      case "Bajo":
      default:
        return "default";
    }
  };
  
  const handleDeleteAll = async () => {
    setIsDeleting(true);
    try {
        if (!firestore) {
            throw new Error("Firestore no está disponible.");
        }

        const patientsCollection = collection(firestore, "patients");
        const querySnapshot = await getDocs(patientsCollection);

        if (querySnapshot.empty) {
            toast({ title: "No hay nada que borrar", description: "La base de datos ya está vacía." });
            setIsAlertOpen(false);
setIsDeleting(false);
            return;
        }

        const BATCH_SIZE = 100;
        let batch = writeBatch(firestore);
        let count = 0;

        for (const docSnapshot of querySnapshot.docs) {
            // También necesitamos eliminar la subcolección de encuentros
            const encountersCollection = collection(firestore, `patients/${docSnapshot.id}/encounters`);
            const encountersSnapshot = await getDocs(encountersCollection);
            for (const encounterDoc of encountersSnapshot.docs) {
                batch.delete(encounterDoc.ref);
            }
            batch.delete(docSnapshot.ref);
            count++;
            if (count % BATCH_SIZE === 0) {
                await batch.commit();
                batch = writeBatch(firestore);
            }
        }
        
        if (count % BATCH_SIZE !== 0 || querySnapshot.size < BATCH_SIZE) {
            await batch.commit();
        }

        toast({
            title: "Éxito",
            description: `Se han eliminado ${querySnapshot.size} pacientes y todos sus registros.`,
        });

        refetchPatients();

    } catch (error) {
        console.error("Error eliminando los pacientes:", error);
        toast({
            variant: "destructive",
            title: "Error al Eliminar",
            description: "No se pudieron eliminar los registros. Por favor, intente de nuevo.",
        });
    } finally {
        setIsDeleting(false);
        setIsAlertOpen(false);
    }
  };


  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Explore y gestione los registros de todos los pacientes del programa."
      >
        <div className="flex items-center gap-2">
            <Button onClick={() => setIsUploadDialogOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Importar Datos
            </Button>
            <Button variant="destructive" onClick={() => setIsAlertOpen(true)} disabled={initialPatients.length === 0}>
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar Todo
            </Button>
        </div>
      </PageHeader>
      <Card>
        <CardContent className="p-4 space-y-4">
          <Input 
            placeholder="Buscar por nombre o RUT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Edad</TableHead>
                  <TableHead>Comp. HTA</TableHead>
                  <TableHead>Comp. DM2</TableHead>
                  <TableHead>Riesgo CV</TableHead>
                  <TableHead>
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.length > 0 ? (
                  patients.map((patient) => (
                    <TableRow key={patient.id}>
                      <TableCell className="font-medium">
                        <div className="flex flex-col">
                          <span>{patient.nombre}</span>
                          <span className="text-xs text-muted-foreground">
                            RUT: {patient.id}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{patient.edadAnos}</TableCell>
                      <TableCell>
                        <CompensationBadge status={patient.compensationHTA?.status} />
                      </TableCell>
                      <TableCell>
                        <CompensationBadge status={patient.compensationDM2?.status} />
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRiskVariant(patient.riskLevel)}>
                           {patient.riskLevel || 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" asChild>
                          <Link href={`/patients/${patient.id}`}>
                            <ChevronRight className="h-4 w-4" />
                            <span className="sr-only">Ver Historial</span>
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                          No hay pacientes registrados. Sube un archivo para empezar.
                      </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <UploadDialog isOpen={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen} />
      
      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción es irreversible y eliminará permanentemente los
              {' '}<strong>{initialPatients.length}</strong> pacientes y todos sus controles de la base de datos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAll}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeleting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {isDeleting ? "Eliminando..." : "Sí, eliminar todo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
