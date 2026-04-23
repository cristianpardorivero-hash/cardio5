"use client";

import * as React from 'react';
import { usePatient, usePatientEncounters } from "@/hooks/use-patients";
import { notFound, useParams } from "next/navigation";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, TrendingUp, FileText, Download, Lock, Network } from 'lucide-react';
import { PageHeader } from "@/components/shared/page-header";
import { PatientSummaryCard } from '@/components/patients/patient-summary-card';
import { EncounterCard } from '@/components/patients/encounter-card';
import { EncounterTimeline } from '@/components/patients/encounter-timeline';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HistoricalDataChart } from '@/components/patients/historical-data-chart';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, 
    ResponsiveContainer, ReferenceLine 
} from "recharts";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useUserProfile } from "@/hooks/use-user-profile";
import { useAuditLogger } from "@/hooks/use-audit-logger";
import { decodeUrlPii } from "@/lib/obfuscator";

export default function PatientPage() {
  const params = useParams();
  const rawId = params?.id;
  // La Ciberseguridad manda: Se desencripta el PII de la URL antes de consultar Firestore
  const obfuscatedId = rawId ? decodeURIComponent(rawId as string) : null;
  const patientId = obfuscatedId ? decodeUrlPii(obfuscatedId) : null;
  
  const [isChartOpen, setIsChartOpen] = React.useState(false);
  const { patient, loading: loadingPatient } = usePatient(patientId || undefined);
  const { encounters, loading: loadingEncounters } = usePatientEncounters(patientId || undefined);
  const { isAdmin, isClinico } = useUserProfile();
  const { logAction } = useAuditLogger();
  const { rules } = useClinicalRules();

  React.useEffect(() => {
    if (patient && patient.id) {
       logAction('VIEW_PATIENT', patient.id, `Consulta de ficha médica.`);
    }
  }, [patient?.id, logAction]);

  const isMedicalStaff = isAdmin || isClinico;
  const isLoading = !patientId || loadingPatient || loadingEncounters;

  const handleExportPDF = () => {
    if (!patient) return;
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.text("RESUMEN CLÍNICO PSCV", 14, 20);
    doc.setFontSize(10);
    doc.text(`Institución: HCUREPTO`, 14, 26);
    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-CL')}`, 14, 30);
    
    // Patient Details
    doc.setFontSize(12);
    doc.text("DATOS DEL PACIENTE", 14, 40);
    doc.setFontSize(10);
    doc.text(`Nombre: ${patient.nombre}`, 14, 46);
    doc.text(`RUT: ${patient.rut || 'N/A'}`, 14, 52);
    doc.text(`Sexo: ${patient.sexo || 'N/A'}`, 14, 58);
    doc.text(`Edad: ${patient.edadAnos || 'N/A'} años`, 14, 64);
    doc.text(`Riesgo Cardiovascular: ${patient.riskLevel || 'Desconocido'}`, 14, 70);

    // Clinical Status
    autoTable(doc, {
        startY: 76,
        head: [['Parámetro', 'Valor', 'Estado', 'Meta', 'Fecha']],
        body: [
            ['Presión Arterial', `${patient.compensationHTA?.value || 'N/A'}/${patient.compensationHTA?.value2 || ''}`, patient.compensationHTA?.status || 'N/A', patient.compensationHTA?.goal || 'N/A', patient.compensationHTA?.date || 'N/A'],
            ['Hemoglobina Glic.', `${patient.compensationDM2?.value || 'N/A'}%`, patient.compensationDM2?.status || 'N/A', patient.compensationDM2?.goal || 'N/A', patient.compensationDM2?.date || 'N/A']
        ],
        theme: 'striped',
        headStyles: { fillColor: [0, 150, 200] }
    });

    // Medications
    if (patient.medications && patient.medications.length > 0) {
        doc.setFontSize(12);
        const finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.text("TRATAMIENTO FARMACOLÓGICO", 14, finalY);
        doc.setFontSize(10);
        doc.text(patient.medications.join(", "), 14, finalY + 6, { maxWidth: 180 });
    }

    // Next Controls
    const controlsY = (doc as any).lastAutoTable.finalY + 30;
    doc.setFontSize(12);
    doc.text("PRÓXIMOS CONTROLES PROGRAMADOS", 14, controlsY);
    doc.setFontSize(10);
    doc.text(`Médico: ${patient.nextControls?.medico || 'No programado'}`, 14, controlsY + 6);
    doc.text(`Enfermera: ${patient.nextControls?.enfermera || 'No programada'}`, 14, controlsY + 12);
    doc.text(`Nutricionista: ${patient.nextControls?.nutricionista || 'No programada'}`, 14, controlsY + 18);

    doc.save(`Ficha_${patient.id}_PSCV.pdf`);
    
    logAction('DOWNLOAD_REM_P', patient.id, 'Descarga de Ficha en PDF');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">Cargando perfil del paciente...</p>
        </div>
      </div>
    );
  }

  if (patientId && !patient) {
    notFound();
  }

  const hasMultipleEncounters = encounters && encounters.length > 1;

  return (
    <>
      <PageHeader
        title={patient?.nombre || "Sin Nombre"}
        description={isMedicalStaff ? `RUT: ${patient?.rut || 'No registrado'} | ID: ${patient?.id}` : `Identificador: ${patient?.id}`}
      >
        <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportPDF}>
                <FileText className="mr-2 h-4 w-4" />
                Exportar Resumen PDF
            </Button>
            <Button variant="outline" asChild>
                <Link href="/patients">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Volver a la lista
                </Link>
            </Button>
        </div>
      </PageHeader>
      
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 xl:col-span-3 space-y-6">
            <PatientSummaryCard patient={patient!} encounters={encounters || []} />
        </div>

        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold">Historial de Atenciones ({encounters?.length ?? 0})</h2>
              {isMedicalStaff && hasMultipleEncounters && (
                <Button variant="outline" size="sm" onClick={() => setIsChartOpen(true)}>
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Ver Gráficos
                </Button>
              )}
            </div>

            {!isMedicalStaff ? (
                <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed rounded-2xl bg-muted/10 space-y-4">
                    <div className="p-4 bg-background rounded-full shadow-sm border">
                        <Lock className="h-8 w-8 text-muted-foreground/40" />
                    </div>
                    <div className="space-y-1">
                        <p className="font-black text-sm uppercase tracking-widest text-muted-foreground">Acceso Clínico Restringido</p>
                        <p className="text-xs text-muted-foreground/60 max-w-[320px] leading-relaxed">
                            Su perfil actual no cuenta con los privilegios médicos necesarios para visualizar el historial detallado de atenciones de este paciente.
                        </p>
                    </div>
                </div>
            ) : encounters && encounters.length > 0 ? (
                <Tabs defaultValue="timeline" className="w-full">
                  <TabsList className="mb-4 bg-muted/50 border">
                    <TabsTrigger value="timeline" className="flex items-center gap-2"><Network className="h-4 w-4" /> Formato Evolución</TabsTrigger>
                    <TabsTrigger value="cards" className="flex items-center gap-2"><FileText className="h-4 w-4" /> Registro Tradicional</TabsTrigger>
                    <TabsTrigger value="evolution" className="flex items-center gap-2"><TrendingUp className="h-4 w-4" /> Tendencia Visual</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="cards" className="space-y-4 mt-0">
                     {encounters.map((encounter, index) => (
                        <EncounterCard key={encounter.id} encounter={encounter} index={index} />
                     ))}
                  </TabsContent>
                  
                  <TabsContent value="timeline" className="mt-0 bg-card rounded-xl border p-4 shadow-sm md:p-8">
                     <EncounterTimeline encounters={encounters} />
                   </TabsContent>

                  <TabsContent value="evolution" className="mt-0">
                    <div className="grid gap-6">
                        <div className="bg-card rounded-2xl border p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-primary" /> Histórico de Presión Arterial
                            </h3>
                            <div className="h-[300px] w-full mt-4">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={encounters.filter(e => e.presionSistolica).sort((a,b) => new Date(a.fechaAtencion).getTime() - new Date(b.fechaAtencion).getTime())}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                                        <XAxis 
                                            dataKey="fechaAtencion" 
                                            tickFormatter={(val) => format(new Date(val), "dd/MM/yy")}
                                            tick={{fontSize: 10, fontWeight: 700}}
                                        />
                                        <YAxis tick={{fontSize: 10}} domain={['dataMin - 10', 'dataMax + 10']} />
                                        <Tooltip 
                                            contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                                            labelStyle={{fontWeight: 800, color: 'hsl(var(--primary))'}}
                                        />
                                        <Legend verticalAlign="top" height={36} wrapperStyle={{fontSize: '10px', fontWeight: 700, textTransform: 'uppercase'}} />
                                        <Line type="monotone" dataKey="presionSistolica" name="Sistólica" stroke="hsl(var(--chart-1))" strokeWidth={3} dot={{r: 4}} />
                                        <Line type="monotone" dataKey="presionDiastolica" name="Diastólica" stroke="hsl(var(--chart-2))" strokeWidth={3} dot={{r: 4}} />
                                        {rules && (
                                            <>
                                                <ReferenceLine y={patient?.edadAnos && patient.edadAnos >= 80 ? rules.metasHTA.mayorIgual80.pas : rules.metasHTA.menor80.pas} stroke="hsl(var(--destructive))" strokeDasharray="3 3" label={{value: 'META PAS', position: 'right', fontSize: 8, fill: 'hsl(var(--destructive))'}} />
                                                <ReferenceLine y={patient?.edadAnos && patient.edadAnos >= 80 ? rules.metasHTA.mayorIgual80.pad : rules.metasHTA.menor80.pad} stroke="hsl(var(--destructive))" strokeDasharray="3 3" label={{value: 'META PAD', position: 'right', fontSize: 8, fill: 'hsl(var(--destructive))'}} />
                                            </>
                                        )}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="bg-card rounded-2xl border p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-emerald-600" /> Histórico de Hemoglobina Glicosilada
                            </h3>
                            <div className="h-[300px] w-full mt-4">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={encounters.filter(e => e.resultadoHemoglobinaGlicosilada).sort((a,b) => new Date(a.fechaAtencion).getTime() - new Date(b.fechaAtencion).getTime())}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                                        <XAxis 
                                            dataKey="fechaAtencion" 
                                            tickFormatter={(val) => format(new Date(val), "dd/MM/yy")}
                                            tick={{fontSize: 10, fontWeight: 700}}
                                        />
                                        <YAxis tick={{fontSize: 10}} domain={['dataMin - 1', 'dataMax + 1']} unit="%" />
                                        <Tooltip 
                                            contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                                            labelStyle={{fontWeight: 800, color: 'hsl(var(--primary))'}}
                                        />
                                        <Legend verticalAlign="top" height={36} wrapperStyle={{fontSize: '10px', fontWeight: 700, textTransform: 'uppercase'}} />
                                        <Line type="monotone" dataKey="resultadoHemoglobinaGlicosilada" name="HbA1c" stroke="hsl(var(--chart-5))" strokeWidth={3} dot={{r: 4}} />
                                        {rules && (
                                            <ReferenceLine y={patient?.edadAnos && patient.edadAnos >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c} stroke="hsl(var(--destructive))" strokeDasharray="3 3" label={{value: 'META HbA1c', position: 'right', fontSize: 8, fill: 'hsl(var(--destructive))'}} />
                                        )}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                  </TabsContent>
                </Tabs>
            ) : (
                <div className="text-center py-12 text-muted-foreground border rounded-lg bg-muted/20">
                    <p>No se encontraron atenciones registradas para este paciente.</p>
                </div>
            )}
        </div>
      </div>
      
      {isMedicalStaff && hasMultipleEncounters && patientId && (
        <HistoricalDataChart
          isOpen={isChartOpen}
          onOpenChange={setIsChartOpen}
          encounters={encounters!}
          patientId={patientId}
        />
      )}
    </>
  );
}