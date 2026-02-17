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
  const [deletionStep, setDeletionStep] = React.useState('');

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

        const BATCH_SIZE = 499;
        let batch = writeBatch(firestore);
        let opsInBatch = 0;

        const commitBatchIfNeeded = async () => {
            if (opsInBatch >= BATCH_SIZE) {
                await batch.commit();
                batch = writeBatch(firestore);
                opsInBatch = 0;
            }
        };

        // 1. Delete all patients and their sub-collections
        setDeletionStep("Buscando pacientes...");
        const patientsSnapshot = await getDocs(collection(firestore, "patients"));
        if (!patientsSnapshot.empty) {
            let patientCount = 0;
            for (const patientDoc of patientsSnapshot.docs) {
                patientCount++;
                setDeletionStep(`Eliminando controles del paciente ${patientCount}/${patientsSnapshot.size}...`);
                const encountersSnapshot = await getDocs(collection(firestore, `patients/${patientDoc.id}/encounters`));
                for (const encounterDoc of encountersSnapshot.docs) {
                    batch.delete(encounterDoc.ref);
                    opsInBatch++;
                    await commitBatchIfNeeded();
                }
                batch.delete(patientDoc.ref);
                opsInBatch++;
                await commitBatchIfNeeded();
            }
        }

        // 2. Delete all appointments
        setDeletionStep("Eliminando citas...");
        const appointmentsSnapshot = await getDocs(collection(firestore, "appointments"));
        if (!appointmentsSnapshot.empty) {
            for (const apptDoc of appointmentsSnapshot.docs) {
                batch.delete(apptDoc.ref);
                opsInBatch++;
                await commitBatchIfNeeded();
            }
        }
        
        // 3. Delete all imports
        setDeletionStep("Eliminando importaciones...");
        const importsSnapshot = await getDocs(collection(firestore, "imports"));
        if (!importsSnapshot.empty) {
            for (const importDoc of importsSnapshot.docs) {
                batch.delete(importDoc.ref);
                opsInBatch++;
                await commitBatchIfNeeded();
            }
        }
        
        // Commit any remaining operations
        if (opsInBatch > 0) {
            setDeletionStep("Finalizando...");
            await batch.commit();
        }

        if (initialPatients.length > 0) {
            toast({
                title: "Éxito",
                description: `Se han eliminado todos los datos de la aplicación.`,
            });
        } else {
            toast({ title: "No hay nada que borrar", description: "La base de datos ya está vacía." });
        }
       
        refetchPatients();

    } catch (error: any) {
        console.error("Error eliminando los datos:", error);
        toast({
            variant: "destructive",
            title: "Error al Eliminar",
            description: error.message || "No se pudieron eliminar los registros. Por favor, intente de nuevo.",
        });
    } finally {
        setIsDeleting(false);
        setIsAlertOpen(false);
        setDeletionStep('');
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
          {isDeleting ? (
            <>
              <AlertDialogHeader>
                  <AlertDialogTitle>Eliminando Datos</AlertDialogTitle>
                  <AlertDialogDescription>
                      Por favor, espera. Esta operación puede tardar varios minutos y no se puede deshacer.
                  </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="flex items-center justify-center gap-4 py-4">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground font-medium">{deletionStep || 'Iniciando...'}</p>
              </div>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta acción es irreversible y eliminará permanentemente los
                  {' '}<strong>{initialPatients.length}</strong> pacientes y todos sus controles de la base de datos.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAll}
                  className="bg-destructive hover:bg-destructive/90"
                >
                  Sí, eliminar todo
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
