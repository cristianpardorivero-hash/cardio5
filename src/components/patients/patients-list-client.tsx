
"use client";

import * as React from "react";
import Link from "next/link";
import type { Patient } from "@/lib/types";
import { useFirestore } from "@/firebase";
import { collection, getDocs, writeBatch, DocumentReference } from "firebase/firestore";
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
import { 
  ChevronRight, Upload, Trash2, Loader2, ShieldCheck, ShieldAlert, 
  AlertTriangle, UserCheck, UserMinus, Clock, FilterX, Search, FileDown,
  Users
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { useUserProfile } from "@/hooks/use-user-profile";
import { startOfDay, add, isAfter } from "date-fns";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { cn } from "@/lib/utils";
import { hasDiagnostic } from "@/lib/clinical-computations";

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

const StatusBadge = ({ status, isExpired }: { status?: 'Activo' | 'Inactivo', isExpired?: boolean }) => {
  if (status === 'Inactivo' || isExpired) {
    return (
      <div className="flex flex-col gap-1 items-start">
        <Badge variant="secondary" className="bg-muted text-muted-foreground"><UserMinus className="mr-1.5 h-3.5 w-3.5" />Inactivo</Badge>
        {isExpired && status !== 'Inactivo' && (
          <span className="text-[8px] text-red-600 font-black uppercase tracking-tighter flex items-center gap-0.5">
            <Clock className="h-2 w-2" /> Seguimiento Expirado
          </span>
        )}
      </div>
    );
  }
  return <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><UserCheck className="mr-1.5 h-3.5 w-3.5" />Activo</Badge>;
};

export function PatientsListClient({ patients: initialPatients }: PatientsListClientProps) {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isAlertOpen, setIsAlertOpen] = React.useState(false);
  const [deletionStep, setDeletionStep] = React.useState('');
  
  // Estados para filtros
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [htaFilter, setHtaFilter] = React.useState("all");
  const [dm2Filter, setDm2Filter] = React.useState("all");
  const [riskFilter, setRiskFilter] = React.useState("all");
  const [diagHtaFilter, setDiagHtaFilter] = React.useState("all");
  const [diagDmFilter, setDiagDmFilter] = React.useState("all");

  const { isAdmin, isLoading: isProfileLoading } = useUserProfile();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const { toast } = useToast();

  const simulationDate = startOfDay(new Date(2026, 1, 18));

  const checkIsExpired = React.useCallback((lastEncounterDate?: string | null) => {
    if (!lastEncounterDate) return true;
    const parts = lastEncounterDate.split('-');
    let y, m, d;
    if (parts[0].length === 4) {
      [y, m, d] = parts.map(Number);
    } else {
      [d, m, y] = parts.map(Number);
    }
    if (isNaN(y)) return true;
    const lastDate = startOfDay(new Date(y, m - 1, d));
    const expiryDate = add(lastDate, { months: 12 });
    return isAfter(simulationDate, expiryDate);
  }, [simulationDate]);

  const patients = React.useMemo(() => {
    const lowercasedFilter = searchTerm.toLowerCase();
    return initialPatients.filter(patient => {
        // Búsqueda por texto
        const matchesSearch = patient.nombre.toLowerCase().includes(lowercasedFilter) ||
                              patient.id.includes(lowercasedFilter);
        
        if (!matchesSearch) return false;

        // Regla proactiva de 12 meses
        const isExpired = checkIsExpired(patient.lastEncounterDate);
        const effectiveStatus = (patient.status === 'Inactivo' || isExpired) ? 'Inactivo' : 'Activo';

        // Filtro por Estado
        if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;

        // Filtro por Compensación HTA
        const effectiveHtaStatus = isExpired ? 'Sin Datos' : (patient.compensationHTA?.status || 'Sin Datos');
        if (htaFilter !== 'all' && effectiveHtaStatus !== htaFilter) return false;

        // Filtro por Compensación DM2
        const effectiveDm2Status = isExpired ? 'Sin Datos' : (patient.compensationDM2?.status || 'Sin Datos');
        if (dm2Filter !== 'all' && effectiveDm2Status !== dm2Filter) return false;

        // Filtro por Riesgo CV
        const effectiveRisk = patient.riskLevel || 'Desconocido';
        if (riskFilter !== 'all' && effectiveRisk !== riskFilter) return false;

        // Filtro Diagnóstico HTA
        if (diagHtaFilter !== 'all') {
            const hasHta = hasDiagnostic(patient, 'hta');
            if (diagHtaFilter === 'yes' && !hasHta) return false;
            if (diagHtaFilter === 'no' && hasHta) return false;
        }

        // Filtro Diagnóstico DM
        if (diagDmFilter !== 'all') {
            const hasDm = hasDiagnostic(patient, 'dm');
            if (diagDmFilter === 'yes' && !hasDm) return false;
            if (diagDmFilter === 'no' && hasDm) return false;
        }

        return true;
    });
  }, [initialPatients, searchTerm, statusFilter, htaFilter, dm2Filter, riskFilter, diagHtaFilter, diagDmFilter, checkIsExpired]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setHtaFilter("all");
    setDm2Filter("all");
    setRiskFilter("all");
    setDiagHtaFilter("all");
    setDiagDmFilter("all");
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const now = new Date().toLocaleDateString('es-CL');
    
    // Header
    doc.setFontSize(18);
    doc.text("NÓMINA DE PACIENTES PSCV", 14, 20);
    doc.setFontSize(10);
    doc.text(`Fecha de Emisión: ${now}`, 14, 28);
    doc.text(`Institución: HCUREPTO`, 14, 33);
    
    // Filtros aplicados
    let yPos = 40;
    const filters = [];
    if (searchTerm) filters.push(`Búsqueda: ${searchTerm}`);
    if (statusFilter !== 'all') filters.push(`Estado: ${statusFilter}`);
    if (htaFilter !== 'all') filters.push(`Comp. HTA: ${htaFilter}`);
    if (dm2Filter !== 'all') filters.push(`Comp. DM2: ${dm2Filter}`);
    if (riskFilter !== 'all') filters.push(`Riesgo: ${riskFilter}`);
    if (diagHtaFilter !== 'all') filters.push(`Diag. HTA: ${diagHtaFilter === 'yes' ? 'Sí' : 'No'}`);
    if (diagDmFilter !== 'all') filters.push(`Diag. DM: ${diagDmFilter === 'yes' ? 'Sí' : 'No'}`);
    
    if (filters.length > 0) {
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Filtros aplicados: ${filters.join(" | ")}`, 14, yPos);
        yPos += 8;
    }

    autoTable(doc, {
        startY: yPos,
        head: [['Nombre', 'RUT', 'Estado', 'Comp. HTA', 'Comp. DM2', 'Riesgo CV']],
        body: patients.map(p => {
            const isExpired = checkIsExpired(p.lastEncounterDate);
            const status = (p.status === 'Inactivo' || isExpired) ? 'Inactivo' : 'Activo';
            const hta = isExpired ? 'Sin Datos' : (p.compensationHTA?.status || 'Sin Datos');
            const dm2 = isExpired ? 'Sin Datos' : (p.compensationDM2?.status || 'Sin Datos');
            return [
                p.nombre,
                p.id,
                status,
                hta,
                dm2,
                p.riskLevel || 'Desconocido'
            ];
        }),
        theme: 'striped',
        headStyles: { fillColor: [0, 150, 200] },
        styles: { fontSize: 8 },
    });

    doc.save(`Nomina_Pacientes_PSCV_${now.replace(/\//g, '-')}.pdf`);
  };

  const getRiskVariant = (
    risk?: "Bajo" | "Moderado" | "Alto" | "Desconocido"
  ): "default" | "secondary" | "destructive" => {
    switch (risk) {
      case "Alto":
        return "destructive";
      case "Moderado":
        return "secondary";
      case "Bajo":
        return "default";
      default:
        return "secondary";
    }
  };
  
  const handleDeleteAll = async () => {
    if (!firestore) return;
    
    const allDocsToDelete: DocumentReference<any>[] = [];
    const BATCH_SIZE = 499;

    setDeletionStep("Buscando pacientes...");
    const patientsSnapshot = await getDocs(collection(firestore, "patients"));
    if (!patientsSnapshot.empty) {
        let patientCount = 0;
        for (const patientDoc of patientsSnapshot.docs) {
            patientCount++;
            setDeletionStep(`Recolectando controles ${patientCount}/${patientsSnapshot.size}...`);
            const encountersSnapshot = await getDocs(collection(firestore, `patients/${patientDoc.id}/encounters`));
            encountersSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));
            allDocsToDelete.push(patientDoc.ref);
        }
    }

    setDeletionStep("Buscando citas...");
    const appointmentsSnapshot = await getDocs(collection(firestore, "appointments"));
    appointmentsSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));
    
    setDeletionStep("Buscando importaciones...");
    const importsSnapshot = await getDocs(collection(firestore, "imports"));
    importsSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));

    if (allDocsToDelete.length === 0) {
        toast({ title: "No hay nada que borrar", description: "La base de datos ya está vacía." });
        return;
    }

    const deletePromises: Promise<void>[] = [];
    for (let i = 0; i < allDocsToDelete.length; i += BATCH_SIZE) {
        const batch = writeBatch(firestore);
        const chunk = allDocsToDelete.slice(i, i + BATCH_SIZE);
        chunk.forEach(ref => batch.delete(ref));
        deletePromises.push(batch.commit());
    }

    setDeletionStep(`Eliminando ${allDocsToDelete.length} documentos...`);
    await Promise.all(deletePromises);
    
    toast({ title: "Éxito", description: `Se han eliminado todos los datos.` });
    refetchPatients();
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeletionStep('Iniciando...');
    try {
      await handleDeleteAll();
    } catch (error: any) {
        console.error("Error eliminando los datos:", error);
        toast({
            variant: "destructive",
            title: "Error al Eliminar",
            description: error.message || "No se pudieron eliminar los registros.",
        });
    } finally {
        setIsDeleting(false);
        setIsAlertOpen(false);
        setDeletionStep('');
    }
  };

  const hasActiveFilters = searchTerm !== "" || statusFilter !== "all" || htaFilter !== "all" || dm2Filter !== "all" || riskFilter !== "all" || diagHtaFilter !== "all" || diagDmFilter !== "all";

  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Explore y gestione los registros de todos los pacientes del programa."
      >
        <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF} disabled={patients.length === 0}>
                <FileDown className="mr-2 h-4 w-4" />
                Exportar PDF
            </Button>
            {!isProfileLoading && isAdmin && (
              <>
                  <Button onClick={() => setIsUploadDialogOpen(true)}>
                      <Upload className="mr-2 h-4 w-4" />
                      Importar Datos
                  </Button>
                  <Button variant="destructive" onClick={() => setIsAlertOpen(true)} disabled={initialPatients.length === 0}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar Todo
                  </Button>
              </>
            )}
        </div>
      </PageHeader>

      <Card className="mb-6">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por nombre o RUT..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            
            <div className="flex flex-wrap gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos (Estado)</SelectItem>
                  <SelectItem value="Activo">Activos</SelectItem>
                  <SelectItem value="Inactivo">Inactivos</SelectItem>
                </SelectContent>
              </Select>

              <Select value={diagHtaFilter} onValueChange={setDiagHtaFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Diag. HTA" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">HTA (Todos)</SelectItem>
                  <SelectItem value="yes">Con HTA</SelectItem>
                  <SelectItem value="no">Sin HTA</SelectItem>
                </SelectContent>
              </Select>

              <Select value={diagDmFilter} onValueChange={setDiagDmFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Diag. DM" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">DM (Todos)</SelectItem>
                  <SelectItem value="yes">Con Diabetes</SelectItem>
                  <SelectItem value="no">Sin Diabetes</SelectItem>
                </SelectContent>
              </Select>

              <Select value={htaFilter} onValueChange={setHtaFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Comp. HTA" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Metas (HTA)</SelectItem>
                  <SelectItem value="Compensado">Compensados</SelectItem>
                  <SelectItem value="No Compensado">No Compensados</SelectItem>
                  <SelectItem value="Sin Datos">Sin Datos</SelectItem>
                </SelectContent>
              </Select>

              <Select value={dm2Filter} onValueChange={setDm2Filter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Comp. DM2" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Metas (DM2)</SelectItem>
                  <SelectItem value="Compensado">Compensados</SelectItem>
                  <SelectItem value="No Compensado">No Compensados</SelectItem>
                  <SelectItem value="Sin Datos">Sin Datos</SelectItem>
                </SelectContent>
              </Select>

              <Select value={riskFilter} onValueChange={setRiskFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Riesgo CV" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos (Riesgo)</SelectItem>
                  <SelectItem value="Bajo">Bajo</SelectItem>
                  <SelectItem value="Moderado">Moderado</SelectItem>
                  <SelectItem value="Alto">Alto</SelectItem>
                  <SelectItem value="Desconocido">Desconocido</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button variant="ghost" onClick={clearFilters} size="icon" title="Limpiar filtros">
                  <FilterX className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 mb-4 px-1">
        <Users className="h-4 w-4 text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          Mostrando <span className={cn("font-bold text-foreground", hasActiveFilters && "text-primary")}>{patients.length.toLocaleString()}</span> de <span className="font-bold text-foreground">{initialPatients.length.toLocaleString()}</span> pacientes totales
        </p>
        {hasActiveFilters && (
          <Badge variant="secondary" className="ml-2 h-5 text-[10px] font-black uppercase tracking-tighter">
            Filtros Activos
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Comp. HTA</TableHead>
                  <TableHead>Comp. DM2</TableHead>
                  <TableHead>Riesgo CV</TableHead>
                  <TableHead className="text-right">Ficha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.length > 0 ? (
                  patients.map((patient) => {
                    const isExpired = checkIsExpired(patient.lastEncounterDate);
                    const effectiveInactive = patient.status === 'Inactivo' || isExpired;
                    
                    return (
                      <TableRow key={patient.id} className={effectiveInactive ? "opacity-60 bg-muted/20" : ""}>
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className={effectiveInactive ? "line-through text-muted-foreground font-bold" : "font-bold"}>{patient.nombre}</span>
                            <span className="text-[10px] text-muted-foreground">
                              RUT: {patient.id}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={patient.status} isExpired={isExpired} />
                        </TableCell>
                        <TableCell>
                          <CompensationBadge status={isExpired ? 'Sin Datos' : (patient.compensationHTA?.status || 'Sin Datos')} />
                        </TableCell>
                        <TableCell>
                          <CompensationBadge status={isExpired ? 'Sin Datos' : (patient.compensationDM2?.status || 'Sin Datos')} />
                        </TableCell>
                        <TableCell>
                          <Badge variant={getRiskVariant(patient.riskLevel as any)} className="font-bold">
                             {patient.riskLevel || 'Desconocido'}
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
                    );
                  })
                ) : (
                  <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                          <div className="flex flex-col items-center gap-2">
                            <AlertTriangle className="h-8 w-8 opacity-20" />
                            <p>No se encontraron pacientes con los filtros seleccionados.</p>
                          </div>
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
                      Por favor, espera. Esta operación puede tardar varios minutos.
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
                  Esta acción es irreversible y eliminará todos los pacientes y sus controles.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleConfirmDelete}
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
