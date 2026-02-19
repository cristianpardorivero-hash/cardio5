
"use client";

import * as React from "react";
import { useCollection, useUser } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import type { ImportBatch } from "@/lib/types";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { UploadDialog } from "@/components/upload/upload-dialog";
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
import { FileUp, File, AlertTriangle, CheckCircle2, Loader2, MessageSquare } from "lucide-react";
import { format } from 'date-fns';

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
  const firestore = useFirestore();
  const { user } = useUser();

  const importsQuery = React.useMemo(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, "imports"), orderBy("createdAt", "desc"));
  }, [firestore, user]);

  const { data: imports, isLoading } = useCollection<ImportBatch>(importsQuery);

  return (
    <>
      <PageHeader
        title="Historial de Importaciones"
        description="Revisa el estado y los resultados de todas las cargas de datos al sistema."
      >
        <Button onClick={() => setIsUploadDialogOpen(true)}>
          <FileUp className="mr-2 h-4 w-4" />
          Nueva Importación
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="p-4">
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Archivo</TableHead>
                  <TableHead>Fecha de Carga</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Observaciones</TableHead>
                  <TableHead className="text-right">Filas Procesadas</TableHead>
                  <TableHead className="text-right">Errores</TableHead>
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
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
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
    </>
  );
}
