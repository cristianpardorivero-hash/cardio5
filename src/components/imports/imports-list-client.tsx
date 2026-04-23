
"use client";

import * as React from "react";
import { useCollection, useUser, useFirestore } from "@/firebase";
import { collection, query, orderBy, getDocs, writeBatch, DocumentReference, doc, deleteDoc } from "firebase/firestore";
import type { ImportBatch } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";


import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { FileUp, File, AlertTriangle, CheckCircle2, Loader2, MessageSquare, Trash2 } from "lucide-react";
import { format } from 'date-fns';
import { useUserProfile } from "@/hooks/use-user-profile";

const StatusBadge = ({ status }: { status: ImportBatch['status']}) => {
    if (status === 'Terminado') {
        return <Badge variant="default" className="bg-green-600 hover:bg-green-700"><CheckCircle2 className="mr-1 h-3 w-3" />Terminado</Badge>;
    }
    if (status === 'Fallido') {
        return <Badge variant="destructive"><AlertTriangle className="mr-1 h-3 w-3" />Fallido</Badge>;
    }
    return <Badge variant="secondary"><Loader2 className="mr-1 h-3 w-3 animate-spin" />Procesando</Badge>;
};


export function ImportsListClient() {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deletionStep, setDeletionStep] = React.useState('');
  const [deleteProgress, setDeleteProgress] = React.useState({ processed: 0, total: 0 });
  const [alertConfig, setAlertConfig] = React.useState<{ title: string; desc: string; confirmTxt: string; action: () => Promise<void> } | null>(null);
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const { isAdmin, isLoading: isProfileLoading } = useUserProfile();

  const importsQuery = React.useMemo(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, "imports"), orderBy("createdAt", "desc"));
  }, [firestore, user]);

  const { data: imports, isLoading } = useCollection<ImportBatch>(importsQuery);

  const chunkArray = <T,>(arr: T[], size: number): T[][] => {
      const res = [];
      for (let i = 0; i < arr.length; i += size) res.push(arr.slice(i, i + size));
      return res;
  };

  const handleDeleteAll = async () => {
    if (!firestore) return;
    const allDocsToDelete: DocumentReference<any>[] = [];

    setDeletionStep("Recolectando expedientes clínicos...");
    const patientsSnapshot = await getDocs(collection(firestore, "patients"));
    const patientRefs = patientsSnapshot.docs;

    // Recolectar documentos e historiales por lotes paralelos (concurrencia segura)
    const patientChunks = chunkArray(patientRefs, 100);
    let count = 0;

    for (const chunk of patientChunks) {
        const promises = chunk.map(async (pDoc) => {
            allDocsToDelete.push(pDoc.ref);
            allDocsToDelete.push(doc(firestore, `patients/${pDoc.id}/pii`, 'identity'));
            allDocsToDelete.push(doc(firestore, `patients/${pDoc.id}/clinical`, 'summary'));
            const encSnap = await getDocs(collection(firestore, `patients/${pDoc.id}/encounters`));
            encSnap.docs.forEach(e => allDocsToDelete.push(e.ref));
        });
        await Promise.all(promises);
        count += chunk.length;
        setDeleteProgress({ processed: count, total: patientRefs.length });
        setDeletionStep(`Recolectando perfiles: ${count} de ${patientRefs.length}...`);
    }

    setDeletionStep("Recolectando meta-datos y reportes...");
    const appointmentsSnapshot = await getDocs(collection(firestore, "appointments"));
    appointmentsSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));
    const importsSnapshot = await getDocs(collection(firestore, "imports"));
    importsSnapshot.docs.forEach(doc => allDocsToDelete.push(doc.ref));

    if (allDocsToDelete.length === 0) {
        toast({ title: "No hay nada que borrar", description: "La base de datos ya está vacía." });
        return;
    }

    const deleteChunks = chunkArray(allDocsToDelete, 499);
    setDeleteProgress({ processed: 0, total: allDocsToDelete.length });
    
    let deletedCount = 0;
    for (let i = 0; i < deleteChunks.length; i++) {
        const batch = writeBatch(firestore);
        deleteChunks[i].forEach(ref => batch.delete(ref));
        await batch.commit();
        deletedCount += deleteChunks[i].length;
        setDeleteProgress({ processed: deletedCount, total: allDocsToDelete.length });
        setDeletionStep(`Exterminando registros definitivos... (${deletedCount}/${allDocsToDelete.length})`);
    }

    toast({ title: "Éxito", description: `Se han purgado ${allDocsToDelete.length} documentos de forma segura.` });
  };

  const handleConfirmAction = async () => {
    if(!alertConfig) return;
    setIsDeleting(true);
    try {
      await alertConfig.action();
    } catch (error: any) {
        toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
        setIsDeleting(false);
        setAlertConfig(null);
        setDeletionStep('');
        setDeleteProgress({ processed: 0, total: 0 });
    }
  };

  const promptDeleteAllDatabase = () => setAlertConfig({
      title: "¿Confirmar destrucción de Base de Datos?",
      desc: "Esta acción es irreversible. Se eliminarán permanentemente todos los pacientes, perfiles (PII), citas, historiales y reportes de importación.",
      confirmTxt: "Sí, Destruir Todo",
      action: async () => {
          setDeletionStep('Iniciando purga total...');
          await handleDeleteAll();
      }
  });

  const promptClearHistory = () => setAlertConfig({
      title: "¿Limpiar Historial de Importaciones?",
      desc: "Esto eliminará todos los registros de esta tabla. No borrará a los pacientes reales del sistema.",
      confirmTxt: "Limpiar Historial",
      action: async () => {
          if (!firestore) return;
          setDeletionStep("Vaciando tabla de historial...");
          const importsSnapshot = await getDocs(collection(firestore, "imports"));
          const batch = writeBatch(firestore);
          importsSnapshot.docs.forEach(d => batch.delete(d.ref));
          await batch.commit();
          toast({ title: "Historial Limpio", description: "Se han borrado todos los registros de la tabla." });
      }
  });

  const promptDeleteSingle = (importId: string) => setAlertConfig({
      title: "¿Eliminar registro de importación?",
      desc: "Este registro desaparecerá de la tabla. Sus pacientes no serán alterados.",
      confirmTxt: "Eliminar",
      action: async () => {
          if (!firestore) return;
          setDeletionStep("Borrando registro...");
          await deleteDoc(doc(firestore, "imports", importId));
          toast({ title: "Registro Borrado", description: "El informe de carga ha sido eliminado." });
      }
  });

  return (
    <>
      <PageHeader
        title="Historial de Importaciones"
        description="Revisa el estado y los resultados de todas las cargas de datos al sistema."
      >
        <div className="flex items-center gap-2">
            {!isProfileLoading && isAdmin && (
              <>
                <Button variant="outline" onClick={promptClearHistory} disabled={!imports || imports.length === 0}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Limpiar Historial
                </Button>
                <Button variant="destructive" onClick={promptDeleteAllDatabase}>
                    <AlertTriangle className="mr-2 h-4 w-4" />
                    Destruir Base de Datos
                </Button>
              </>
            )}
            <Button onClick={() => setIsUploadDialogOpen(true)}>
              <FileUp className="mr-2 h-4 w-4" />
              Nueva Importación
            </Button>
        </div>
      </PageHeader>
      <Card>
        <CardContent className="p-4">
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Archivo</TableHead>
                  <TableHead>Tipo de Reporte</TableHead>
                  <TableHead>Fecha de Carga</TableHead>
                  <TableHead>Estado</TableHead>

                  <TableHead>Observaciones</TableHead>
                  <TableHead className="text-right">Filas Procesadas</TableHead>
                  <TableHead className="text-right">Errores</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : imports && imports.length > 0 ? (
                  imports.map((batch) => (
                    <TableRow key={batch.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                            <File className="h-4 w-4 text-muted-foreground"/>
                            <span>{batch.originalFileName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn(
                            "font-black tracking-tighter uppercase text-[9px]",
                            batch.type === 'Tarjetero' && "text-blue-600 border-blue-200 bg-blue-50",
                            batch.type === 'Pie Diabético' && "text-purple-600 border-purple-200 bg-purple-50",
                            (!batch.type || batch.type === 'Manual') && "text-slate-600 border-slate-200 bg-slate-50"
                        )}>
                            {batch.type || 'Manual'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {batch.createdAt ? format(batch.createdAt.toDate(), 'dd/MM/yyyy HH:mm') : 'N/A'}
                      </TableCell>

                      <TableCell>
                        <StatusBadge status={batch.status} />
                      </TableCell>
                      <TableCell className="max-w-[300px]">
                        {batch.notes ? (
                            <div className="flex items-start gap-2 text-xs text-muted-foreground italic">
                                <MessageSquare className="h-3 w-3 mt-0.5 shrink-0" />
                                <span className="line-clamp-2">{batch.notes}</span>
                            </div>
                        ) : (
                            <span className="text-[10px] text-muted-foreground/50 uppercase font-black tracking-widest">Sin notas</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{batch.processedRows ?? 'N/A'} / {batch.totalRows ?? 'N/A'}</TableCell>
                      <TableCell className="text-right">{batch.errorCount ?? 0}</TableCell>
                      <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => promptDeleteSingle(batch.id)} title="Eliminar este historial" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                             <Trash2 className="h-4 w-4" />
                          </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      No hay importaciones registradas. Sube un archivo para empezar.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <UploadDialog isOpen={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen} />
      
      <AlertDialog open={!!alertConfig} onOpenChange={(open) => !open && setAlertConfig(null)}>
        <AlertDialogContent className="max-w-md">
          {isDeleting ? (
            <div className="flex flex-col items-center justify-center gap-4 py-8 px-4 w-full">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-center">Ejecutando Acción</AlertDialogTitle>
                  <AlertDialogDescription className="sr-only">Procesando...</AlertDialogDescription>
                </AlertDialogHeader>
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground font-black uppercase tracking-widest text-center mt-2">{deletionStep || 'Procesando...'}</p>
                {deleteProgress.total > 0 && (
                    <div className="w-full space-y-2 mt-4 text-left">
                        <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                            <span>Progreso de Operación</span>
                            <span>{Math.round((deleteProgress.processed / deleteProgress.total) * 100)}%</span>
                        </div>
                        <Progress value={(deleteProgress.processed / deleteProgress.total) * 100} className="h-2 w-full bg-slate-100" />
                    </div>
                )}
            </div>
          ) : alertConfig ? (
            <>
              <AlertDialogHeader>
                <div className="p-3 bg-destructive/10 rounded-full w-fit mb-4"><Trash2 className="h-6 w-6 text-destructive" /></div>
                <AlertDialogTitle className="text-xl">{alertConfig.title}</AlertDialogTitle>
                <AlertDialogDescription className="text-sm leading-relaxed">
                  {alertConfig.desc}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-6 gap-3">
                <AlertDialogCancel className="font-bold border-none">Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmAction} className="bg-destructive hover:bg-destructive/90 font-bold px-6">{alertConfig.confirmTxt}</AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
