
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
import { ChevronRight, Upload, Trash2, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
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

type PatientsListClientProps = {
  patients: Patient[];
};

export function PatientsListClient({ patients: allAttentions }: PatientsListClientProps) {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isAlertOpen, setIsAlertOpen] = React.useState(false);
  
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const { toast } = useToast();

  // Agrupamos las atenciones por paciente y nos quedamos con la más reciente
  const patients = React.useMemo(() => {
    const patientMap = new Map<string, Patient>();
    allAttentions.forEach(attention => {
      if (!attention.id) return;
      const existing = patientMap.get(attention.id);
      if (!existing || new Date(attention.fechaAtencion || 0) > new Date(existing.fechaAtencion || 0)) {
        patientMap.set(attention.id, attention);
      }
    });
    return Array.from(patientMap.values());
  }, [allAttentions]);


  const getRiskVariant = (
    risk?: "Bajo" | "Medio" | "Alto"
  ): "default" | "secondary" | "destructive" => {
    switch (risk) {
      case "Alto":
        return "destructive";
      case "Medio":
        return "secondary";
      case "Bajo":
      default:
        return "default";
    }
  };

  const formatDate = (dateValue?: string | number) => {
    if (!dateValue) {
      return "N/A";
    }
    try {
      if (typeof dateValue === 'number') {
        const excelEpoch = new Date(Date.UTC(1899, 11, 30));
        const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
        return format(date, "dd/MM/yyyy", { locale: es });
      }
      const date = parseISO(String(dateValue));
      return format(date, "dd/MM/yyyy", { locale: es });
    } catch {
      return String(dateValue);
    }
  };
  
  const getDiagnoses = (patient: Patient) => {
    const diagnoses = [patient.diagnostico1, patient.diagnostico2, patient.diagnostico3].filter(Boolean);
    return diagnoses.length > 0 ? diagnoses.join(', ') : 'N/A';
  }

  const handleDeleteAll = async () => {
    setIsDeleting(true);
    try {
        if (!firestore) {
            throw new Error("Firestore no está disponible.");
        }

        const patientsCollection = collection(firestore, "basedatos");
        const querySnapshot = await getDocs(patientsCollection);

        if (querySnapshot.empty) {
            toast({ title: "No hay nada que borrar", description: "La base de datos ya está vacía." });
            setIsAlertOpen(false);
            setIsDeleting(false);
            return;
        }

        const BATCH_SIZE = 500;
        let batch = writeBatch(firestore);
        let count = 0;

        for (const doc of querySnapshot.docs) {
            batch.delete(doc.ref);
            count++;
            if (count % BATCH_SIZE === 0) {
                await batch.commit();
                batch = writeBatch(firestore);
            }
        }
        
        if (count % BATCH_SIZE !== 0) {
            await batch.commit();
        }

        toast({
            title: "Éxito",
            description: `Se han eliminado ${querySnapshot.size} registros de atenciones.`,
        });

        await refetchPatients();

    } catch (error) {
        console.error("Error eliminando las atenciones:", error);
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
        description="Explore y gestione los registros de todos los pacientes."
      >
        <div className="flex items-center gap-2">
            <Button onClick={() => setIsUploadDialogOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Subir Datos
            </Button>
            <Button variant="destructive" onClick={() => setIsAlertOpen(true)} disabled={allAttentions.length === 0}>
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar Registros
            </Button>
        </div>
      </PageHeader>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead className="hidden sm:table-cell">Última Atención</TableHead>
                <TableHead>Diagnóstico Principal</TableHead>
                <TableHead>Riesgo</TableHead>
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
                        <span className="text-xs text-muted-foreground md:hidden">
                          {formatDate(patient.fechaAtencion)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{formatDate(patient.fechaAtencion)}</TableCell>
                    <TableCell className="hidden md:table-cell truncate max-w-xs">
                      {patient.diagnostico1 || 'N/A'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getRiskVariant(patient.riesgoCardiovascular)}>
                        {patient.riesgoCardiovascular || 'N/A'}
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
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        No hay pacientes registrados. Sube un archivo para empezar.
                    </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <UploadDialog isOpen={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen} />
      
      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción es irreversible y eliminará permanentemente los
              {' '}<strong>{allAttentions.length}</strong> registros de atenciones de la base de datos.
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
