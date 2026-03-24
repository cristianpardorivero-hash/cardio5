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
  Users, Eye
} from "lucide-react";
import { PatientQuickViewSheet } from "./patient-quick-view-sheet";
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
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { cn } from "@/lib/utils";
import { hasDiagnostic, isPatientBajoControl } from "@/lib/clinical-computations";
import { useAuditLogger } from "@/hooks/use-audit-logger";
import { encodeUrlPii } from "@/lib/obfuscator";

type PatientsListClientProps = {
  patients: Patient[];
};

const CompensationBadge = ({ status }: { status?: 'Compensado' | 'No Compensado' | 'Sin Datos' }) => {
  if (status === 'Compensado') {
    return <Badge variant="default" className="bg-green-600 hover:bg-green-700"><ShieldCheck className="mr-1.5 h-3.5 w-3.5" />Compensado</Badge>;
  }
  if (status === 'No Compensado') {
    return (
      <Badge variant="destructive" className="relative pr-6">
        <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />No Compensado
        <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600 border shadow-sm"></span>
        </span>
      </Badge>
    );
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
  const [quickViewPatient, setQuickViewPatient] = React.useState<Patient | null>(null);
  
  // Estados para filtros
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [htaFilter, setHtaFilter] = React.useState("all");
  const [dm2Filter, setDm2Filter] = React.useState("all");
  const [riskFilter, setRiskFilter] = React.useState("all");
  const [diagHtaFilter, setDiagHtaFilter] = React.useState("all");
  const [diagDmFilter, setDiagDmFilter] = React.useState("all");
  const [sectorFilter, setSectorFilter] = React.useState("all");

  const { isAdmin, isClinico, isLoading: isProfileLoading } = useUserProfile();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const { toast } = useToast();
  const { logAction } = useAuditLogger();

  const patients = React.useMemo(() => {
    const lowercasedFilter = searchTerm.toLowerCase();
    return initialPatients.filter(patient => {
        // Búsqueda por texto
        const matchesSearch = patient.nombre.toLowerCase().includes(lowercasedFilter) ||
                              patient.id.includes(lowercasedFilter);
        
        if (!matchesSearch) return false;

        // Regla unificada de 12 meses
        const isUnderControl = isPatientBajoControl(patient);
        const effectiveStatus = isUnderControl ? 'Activo' : 'Inactivo';

        // Filtro por Estado
        if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;

        // Filtro por Compensación HTA (forzado Sin Datos si no está bajo control)
        const effectiveHtaStatus = !isUnderControl ? 'Sin Datos' : (patient.compensationHTA?.status || 'Sin Datos');
        if (htaFilter !== 'all' && effectiveHtaStatus !== htaFilter) return false;

        // Filtro por Compensación DM2 (forzado Sin Datos si no está bajo control)
        const effectiveDm2Status = !isUnderControl ? 'Sin Datos' : (patient.compensationDM2?.status || 'Sin Datos');
        if (dm2Filter !== 'all' && effectiveDm2Status !== dm2Filter) return false;

        // Filtro por Riesgo CV
        const effectiveRisk = patient.riskLevel || 'Desconocido';
        if (riskFilter !== 'all' && effectiveRisk !== riskFilter) return false;

        // Filtro Diagnóstico HTA (usando motor clínico)
        if (diagHtaFilter !== 'all') {
            const hasHta = hasDiagnostic(patient, 'hta');
            if (diagHtaFilter === 'yes' && !hasHta) return false;
            if (diagHtaFilter === 'no' && hasHta) return false;
        }

        // Filtro Diagnóstico DM (usando motor clínico)
        if (diagDmFilter !== 'all') {
            const hasDm = hasDiagnostic(patient, 'dm');
            if (diagDmFilter === 'yes' && !hasDm) return false;
            if (diagDmFilter === 'no' && hasDm) return false;
        }

        // Filtro por Sector
        if (sectorFilter !== 'all' && (patient.sector || 'Sin Sector') !== sectorFilter) return false;

        return true;
    });
  }, [initialPatients, searchTerm, statusFilter, htaFilter, dm2Filter, riskFilter, diagHtaFilter, diagDmFilter, sectorFilter]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setHtaFilter("all");
    setDm2Filter("all");
    setRiskFilter("all");
    setDiagHtaFilter("all");
    setDiagDmFilter("all");
    setSectorFilter("all");
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const now = new Date().toLocaleDateString('es-CL');
    
    doc.setFontSize(18);
    doc.text("NÓMINA DE PACIENTES PSCV", 14, 20);
    doc.setFontSize(10);
    doc.text(`Fecha de Emisión: ${now}`, 14, 28);
    doc.text(`Institución: HCUREPTO`, 14, 33);
    
    let yPos = 40;
    const filters = [];
    if (searchTerm) filters.push(`Búsqueda: ${searchTerm}`);
    if (statusFilter !== 'all') filters.push(`Estado: ${statusFilter}`);
    if (htaFilter !== 'all') filters.push(`Comp. HTA: ${htaFilter}`);
    if (dm2Filter !== 'all') filters.push(`Comp. DM2: ${dm2Filter}`);
    if (riskFilter !== 'all') filters.push(`Riesgo: ${riskFilter}`);
    if (diagHtaFilter !== 'all') filters.push(`Diag. HTA: ${diagHtaFilter === 'yes' ? 'Sí' : 'No'}`);
    if (diagDmFilter !== 'all') filters.push(`Diag. DM: ${diagDmFilter === 'yes' ? 'Sí' : 'No'}`);
    if (sectorFilter !== 'all') filters.push(`Sector: ${sectorFilter}`);
    
    if (filters.length > 0) {
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Filtros aplicados: ${filters.join(" | ")}`, 14, yPos);
        yPos += 8;
    }

    autoTable(doc, {
        startY: yPos,
        head: [['Nombre', 'RUT', 'Sector', 'Estado', 'Comp. HTA', 'Comp. DM2', 'Riesgo CV']],
        body: patients.map(p => {
            const isUnderControl = isPatientBajoControl(p);
            const status = isUnderControl ? 'Activo' : 'Inactivo';
            const hta = !isUnderControl ? 'Sin Datos' : (p.compensationHTA?.status || 'Sin Datos');
            const dm2 = !isUnderControl ? 'Sin Datos' : (p.compensationDM2?.status || 'Sin Datos');
            return [
                p.nombre,
                p.rut || '',
                p.sector || 'Sin Sector',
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

    // Trazabilidad legal de exportación
    logAction('DOWNLOAD_REM_P', 'NOMINA_PDF', `Descarga con ${patients.length} resultados bajo filtros: ${filters.join(" | ")}`);
  };

  const getRiskVariant = (risk?: string): "default" | "secondary" | "destructive" => {
    switch (risk) {
      case "Alto": return "destructive";
      case "Moderado": return "secondary";
      case "Bajo": return "default";
      default: return "secondary";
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

    const appointmentsSnapshot = await getDocs(collection(firestore, "appointments"));
    appointmentsSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));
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
        toast({ variant: "destructive", title: "Error al Eliminar", description: error.message });
    } finally {
        setIsDeleting(false);
        setIsAlertOpen(false);
        setDeletionStep('');
    }
  };

  const hasActiveFilters = searchTerm !== "" || statusFilter !== "all" || htaFilter !== "all" || dm2Filter !== "all" || riskFilter !== "all" || diagHtaFilter !== "all" || diagDmFilter !== "all" || sectorFilter !== "all";

  return (
    <>
      <PageHeader
        title="Gestión de Pacientes"
        description="Explore y gestione los registros de todos los pacientes del programa con filtros avanzados de compensación."
      >
        <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF} disabled={patients.length === 0}>
                <FileDown className="mr-2 h-4 w-4" />
                Exportar Nómina (PDF)
            </Button>
            {!isProfileLoading && (isAdmin || isClinico) && (
              <Button onClick={() => setIsUploadDialogOpen(true)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Importar Excel
              </Button>
            )}
            {!isProfileLoading && isAdmin && (
              <Button variant="destructive" onClick={() => setIsAlertOpen(true)} disabled={initialPatients.length === 0}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Limpiar Base de Datos
              </Button>
            )}
        </div>
      </PageHeader>

      <Card className="mb-8 border-none shadow-none bg-muted/20">
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por Nombre del Paciente o RUT..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-11 bg-background border-border/50"
              />
            </div>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters} className="h-11 px-6 text-xs font-black uppercase tracking-widest gap-2">
                <FilterX className="h-4 w-4" />
                Limpiar Filtros
              </Button>
            )}
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Estado Programa</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los Estados</SelectItem>
                  <SelectItem value="Activo">Solo Activos</SelectItem>
                  <SelectItem value="Inactivo">Solo Inactivos</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Diagnóstico HTA</label>
              <Select value={diagHtaFilter} onValueChange={setDiagHtaFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="HTA" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">HTA (Todos)</SelectItem>
                  <SelectItem value="yes">Con Hipertensión</SelectItem>
                  <SelectItem value="no">Sin Hipertensión</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Diagnóstico DM</label>
              <Select value={diagDmFilter} onValueChange={setDiagDmFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="DM" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">DM (Todos)</SelectItem>
                  <SelectItem value="yes">Con Diabetes</SelectItem>
                  <SelectItem value="no">Sin Diabetes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Meta P. Arterial</label>
              <Select value={htaFilter} onValueChange={setHtaFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="Metas HTA" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Cualquier Meta</SelectItem>
                  <SelectItem value="Compensado">Compensados</SelectItem>
                  <SelectItem value="No Compensado">No Compensados</SelectItem>
                  <SelectItem value="Sin Datos">Sin Datos (Expirados)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Meta HbA1c</label>
              <Select value={dm2Filter} onValueChange={setDm2Filter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="Metas DM2" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Cualquier Meta</SelectItem>
                  <SelectItem value="Compensado">Compensados</SelectItem>
                  <SelectItem value="No Compensado">No Compensados</SelectItem>
                  <SelectItem value="Sin Datos">Sin Datos (Expirados)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Riesgo Cardiovascular</label>
              <Select value={riskFilter} onValueChange={setRiskFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="Riesgo CV" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los Riesgos</SelectItem>
                  <SelectItem value="Bajo">Riesgo Bajo</SelectItem>
                  <SelectItem value="Moderado">Riesgo Moderado</SelectItem>
                  <SelectItem value="Alto">Riesgo Alto</SelectItem>
                  <SelectItem value="Desconocido">Desconocido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-tighter text-muted-foreground ml-1">Sector Institucional</label>
              <Select value={sectorFilter} onValueChange={setSectorFilter}>
                <SelectTrigger className="h-10 bg-background border-border/50">
                  <SelectValue placeholder="Sector" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Cualquier Sector</SelectItem>
                  <SelectItem value="Azul">Sector Azul</SelectItem>
                  <SelectItem value="Rojo">Sector Rojo</SelectItem>
                  <SelectItem value="Amarillo">Sector Amarillo</SelectItem>
                  <SelectItem value="Sin Sector">Sin Sector</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg"><Users className="h-4 w-4 text-primary" /></div>
            <p className="text-sm font-medium text-muted-foreground">
              Mostrando <span className={cn("font-bold text-foreground", hasActiveFilters && "text-primary")}>{patients.length.toLocaleString()}</span> pacientes de <span className="font-bold text-foreground">{initialPatients.length.toLocaleString()}</span> registrados
            </p>
        </div>
      </div>

      <Card className="border-none shadow-xl overflow-hidden">
        <CardContent className="p-0">
          <div className="border-t">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest">Paciente</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest">Estado en Programa</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest text-center">Comp. P.A.</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest text-center">Comp. HbA1c</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest text-center">Sector</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest text-center">Riesgo CV</TableHead>
                  <TableHead className="text-right font-black uppercase text-[10px] tracking-widest">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.length > 0 ? (
                  patients.map((patient) => {
                    const isUnderControl = isPatientBajoControl(patient);
                    const effectiveInactive = !isUnderControl || patient.status === 'Inactivo';
                    
                    return (
                      <TableRow key={patient.id} className={cn("transition-colors", effectiveInactive ? "opacity-60 bg-muted/20" : "hover:bg-muted/30")}>
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className={cn("text-sm", effectiveInactive ? "line-through text-muted-foreground font-bold" : "font-bold")}>{patient.nombre}</span>
                            <span className="text-[10px] text-muted-foreground font-mono">RUT: {patient.rut}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={patient.status} isExpired={!isUnderControl} />
                        </TableCell>
                        <TableCell className="text-center">
                          <CompensationBadge status={!isUnderControl ? 'Sin Datos' : (patient.compensationHTA?.status || 'Sin Datos')} />
                        </TableCell>
                        <TableCell className="text-center">
                          <CompensationBadge status={!isUnderControl ? 'Sin Datos' : (patient.compensationDM2?.status || 'Sin Datos')} />
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className="font-bold text-[10px] uppercase tracking-tighter">
                             {patient.sector || 'Sin Sector'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={getRiskVariant(patient.riskLevel as any)} className="font-black text-[10px] uppercase tracking-tighter">
                             {patient.riskLevel || 'Desconocido'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end items-center gap-1">
                            <Button variant="ghost" size="icon" onClick={() => setQuickViewPatient(patient)} title="Vista Rápida" className="h-8 w-8 text-muted-foreground hover:text-primary">
                               <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" asChild className="hover:bg-primary/10 hover:text-primary group">
                              <Link href={`/patients/${encodeUrlPii(patient.id)}`} className="flex items-center gap-2">
                                <span className="text-xs font-bold">Ficha</span>
                                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                      <TableCell colSpan={6} className="h-64 text-center text-muted-foreground">
                          <div className="flex flex-col items-center gap-4">
                            <div className="p-4 bg-muted rounded-full"><AlertTriangle className="h-10 w-10 opacity-40" /></div>
                            <p className="font-bold text-foreground">No se encontraron resultados</p>
                            <Button variant="link" onClick={clearFilters} className="text-primary font-bold">Restablecer todos los filtros</Button>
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
        <AlertDialogContent className="max-w-md">
          {isDeleting ? (
            <div className="flex flex-col items-center justify-center gap-4 py-8">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-center">Eliminando Registros</AlertDialogTitle>
                  <AlertDialogDescription className="sr-only">Por favor espere mientras se limpian los datos del sistema.</AlertDialogDescription>
                </AlertDialogHeader>
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground font-black uppercase tracking-widest">{deletionStep || 'Borrando...'}</p>
            </div>
          ) : (
            <>
              <AlertDialogHeader>
                <div className="p-3 bg-destructive/10 rounded-full w-fit mb-4"><Trash2 className="h-6 w-6 text-destructive" /></div>
                <AlertDialogTitle className="text-xl">¿Confirmar eliminación masiva?</AlertDialogTitle>
                <AlertDialogDescription className="text-sm leading-relaxed">Esta acción es irreversible. Se eliminarán todos los registros clínicos del sistema.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-6 gap-3">
                <AlertDialogCancel className="font-bold border-none">Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive hover:bg-destructive/90 font-bold px-6">Eliminar Todo</AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      <PatientQuickViewSheet 
        patient={quickViewPatient} 
        isOpen={!!quickViewPatient} 
        onOpenChange={(isOpen) => !isOpen && setQuickViewPatient(null)} 
      />
    </>
  );
}
