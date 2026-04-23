"use client";

import { type Patient, type Encounter } from "@/lib/types";
import { calculateCVEventRisk, calculateAbandonmentRisk } from "@/lib/predictive-analytics";
import Image from "next/image";
import { getAvatarById } from "@/lib/placeholder-images";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  User, Cake, AlertTriangle, ShieldCheck, ShieldAlert, 
  HeartPulse, Droplet, Calendar, Stethoscope, Activity, 
  Power, Apple, Info, Waves, Scale, Pill, Eye, Zap, FlaskConical, Clock, BrainCircuit, FileText, Network, Footprints, Thermometer
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useFirestore } from "@/firebase";
import { doc } from "firebase/firestore";
import { updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import * as React from "react";
import { motion } from "framer-motion";

import { startOfDay, add, isAfter } from "date-fns";
import { useUserProfile } from "@/hooks/use-user-profile";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type PatientSummaryCardProps = {
  patient: Patient;
  encounters?: Encounter[];
};

const formatDateLiteral = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
        const parts = dateStr.split('-');
        let date;
        if (parts[0].length === 4) {
          date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        } else {
          date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        }
        return date.toLocaleDateString('es-CL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return dateStr;
    }
};

function InfoItem({
  icon: Icon,
  label,
  value,
  unit,
  className
}: {
  icon: React.ElementType;
  label: string;
  value?: string | number | null;
  unit?: string;
  className?: string;
}) {
    if (value === null || value === undefined) return null;
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
      <div className="flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-medium text-sm">
          {value} {unit ?? ''}
        </p>
      </div>
    </div>
  );
}

const CompensationStatus = ({ label, data }: {label: string, data: Patient['compensationHTA']}) => {
    if (!data) return null;
    
    const isVencido = data.status === 'Sin Datos' && data.date;

    return (
        <div className="flex items-start gap-3">
             {data.status === 'Compensado' && <ShieldCheck className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />}
             {data.status === 'No Compensado' && <ShieldAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />}
             {data.status === 'Sin Datos' && <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />}
            <div className="flex-1">
                <div className="flex items-center gap-2">
                    <p className="font-bold text-sm">
                        {label}: {data.status}
                    </p>
                    {isVencido && (
                        <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter border border-amber-200">
                            Vencido
                        </span>
                    )}
                </div>
                {(data.value != null || data.date != null) && (
                    <p className="text-xs text-muted-foreground">
                        {`Valor: ${data.value?.toFixed(1) || 'N/A'}${data.value2 ? '/' + data.value2 : ''} (Meta: ${data.goal}) el ${formatDateLiteral(data.date)}`}
                    </p>
                )}
            </div>
        </div>
    )
}

const VigenciaItem = ({ label, data, icon: Icon }: { label: string, data?: any, icon: React.ElementType }) => {
    if (!data) return null;
    
    const statusColors = {
        'Vigente': 'text-green-600 bg-green-50 border-green-100',
        'Próximo a Vencer': 'text-amber-600 bg-amber-50 border-amber-100',
        'Atrasado': 'text-red-600 bg-red-50 border-red-100',
        'Sin Registro': 'text-muted-foreground bg-muted border-border'
    };

    return (
        <div className={cn("flex items-center justify-between p-2 rounded-lg border", statusColors[data.status as keyof typeof statusColors] || statusColors['Sin Registro'])}>
            <div className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-tight">{label}</span>
                    <span className="text-[9px] font-medium">{data.status}</span>
                </div>
            </div>
            {data.lastDate && (
                <div className="text-right">
                    <p className="text-[9px] font-bold">Último: {formatDateLiteral(data.lastDate)}</p>
                    <p className="text-[8px] opacity-70">Vence: {formatDateLiteral(data.dueDate)}</p>
                </div>
            )}
        </div>
    )
}

export function PatientSummaryCard({ patient, encounters = [] }: PatientSummaryCardProps) {
  const avatar = getAvatarById(patient.avatarId);
  const firestore = useFirestore();
  const { toast } = useToast();
  const { isAdmin } = useUserProfile();

  const cvRisk = React.useMemo(() => calculateCVEventRisk(patient, encounters), [patient, encounters]);
  const churnRisk = React.useMemo(() => calculateAbandonmentRisk(patient, encounters), [patient, encounters]);

  const simulationDate = startOfDay(new Date(2026, 1, 18));
  
  // Lógica de cálculo de estado visual inmediato
  const isExpired = React.useMemo(() => {
    if (!patient.lastEncounterDate) return true;
    const parts = patient.lastEncounterDate.split('-');
    let y, m, d;
    if (parts[0].length === 4) {
      [y, m, d] = parts.map(Number);
    } else {
      [d, m, y] = parts.map(Number);
    }
    const lastDate = startOfDay(new Date(y, m - 1, d));
    const expiryDate = add(lastDate, { months: 12 });
    return isAfter(simulationDate, expiryDate);
  }, [patient.lastEncounterDate, simulationDate]);

  const effectiveStatus = isExpired ? 'Inactivo' : patient.status;

  const getRiskVariant = (risk?: string): "destructive" | "secondary" | "default" => {
    if (risk === "Alto") return "destructive";
    if (risk === "Moderado") return "secondary";
    return "default";
  };

  const handleStatusToggle = (checked: boolean) => {
    const newStatus = checked ? 'Activo' : 'Inactivo';
    const patientRef = doc(firestore, 'patients', patient.id);
    updateDocumentNonBlocking(patientRef, { status: newStatus });
    toast({
      title: `Paciente marcado como ${newStatus}`,
      description: newStatus === 'Inactivo' 
        ? "Se ha detenido el cálculo de citas y se ha excluido del dashboard."
        : "El paciente ha sido reactivado en el programa.",
    });
  };

  const handleAnonymize = () => {
    const patientRef = doc(firestore, 'patients', patient.id);
    updateDocumentNonBlocking(patientRef, { 
        nombre: "[PACIENTE ANONIMIZADO LEY 19.628]", 
        rut: "00.000.000-0",
        sexo: "No especificado",
        status: "Inactivo"
    });
    toast({
        title: "Identidad Destruida",
        description: "El paciente ha sido anonimizado irreversiblemente según el Derecho al Olvido de la Ley 19.628.",
        variant: "destructive"
    });
  };

  const chronicDiagnoses = [
    { name: 'Hipertensión', icon: HeartPulse, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100' },
    { name: 'Diabetes', icon: Droplet, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
    { name: 'Dislipidemia', icon: Waves, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
    { name: 'Obesidad', icon: Scale, color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100' }
  ].filter(c => patient.comorbidities?.some(com => com.toLowerCase().includes(c.name.toLowerCase())));

  return (
    <Card className="shadow-xl shadow-primary/5 hover:shadow-2xl hover:shadow-primary/10 border-2 hover:-translate-y-1 transition-all duration-500 bg-background/60 dark:bg-card/60 backdrop-blur-2xl">
      <CardHeader className="items-center text-center pb-2">
        {avatar && (
          <div className="relative">
            <Image
              src={avatar.imageUrl}
              alt={`Avatar de ${patient.nombre}`}
              width={96}
              height={96}
              className={cn("rounded-full border-4 shadow-sm", effectiveStatus === 'Inactivo' ? "grayscale opacity-50" : "border-primary/10")}
              data-ai-hint={avatar.imageHint}
            />
            {effectiveStatus === 'Inactivo' && (
              <Badge className="absolute bottom-0 right-0 bg-destructive text-white border-2 border-background">Inactivo</Badge>
            )}
          </div>
        )}
        <CardTitle className="text-xl mt-4 font-black">{patient.nombre}</CardTitle>
        <CardDescription className="flex flex-col items-center gap-3 mt-2">
            {patient.riskLevel && (
                <Badge variant={getRiskVariant(patient.riskLevel)} className="px-4 py-1 font-bold text-sm uppercase tracking-wider">
                    Riesgo {patient.riskLevel}
                </Badge>
            )}
            
            <div className={cn(
              "flex flex-col items-center gap-2 p-3 rounded-2xl border w-full",
              isExpired ? "bg-red-50 border-red-200" : "bg-muted/40"
            )}>
                <div className="flex items-center gap-3">
                    <Label htmlFor="status-toggle" className="text-[10px] font-black uppercase tracking-widest cursor-pointer">Estado en Programa</Label>
                    <Switch 
                      id="status-toggle" 
                      checked={effectiveStatus !== 'Inactivo'} 
                      onCheckedChange={handleStatusToggle}
                      disabled={isExpired}
                    />
                </div>
                <div className="flex items-center gap-3 mt-2 pt-2 border-t w-full justify-center border-dashed">
                    <ShieldCheck className={cn("h-4 w-4", patient.consentimientoLey19628 ? "text-emerald-500" : "text-muted-foreground opacity-30")} />
                    <Label htmlFor="consent-toggle" className="text-[10px] font-black uppercase tracking-widest cursor-pointer">Privacidad Ley 19.628</Label>
                    <Switch 
                      id="consent-toggle" 
                      checked={!!patient.consentimientoLey19628} 
                      onCheckedChange={(checked) => {
                          const patientRef = doc(firestore, 'patients', patient.id);
                          updateDocumentNonBlocking(patientRef, { consentimientoLey19628: checked });
                          toast({title: "Consentimiento Actualizado", description: "Se ha registrado la autorización de tratamiento de datos."});
                      }}
                    />
                </div>
                {isExpired && (
                  <div className="flex items-center gap-1.5 text-[9px] text-red-600 font-bold uppercase animate-pulse">
                    <Clock className="h-3 w-3" /> Pérdida de Seguimiento (&gt;12 meses)
                  </div>
                )}
            </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-4">
        <div className="grid grid-cols-2 gap-4">
            <InfoItem icon={User} label="Sexo" value={patient.sexo} />
            <InfoItem icon={Cake} label="Edad" value={patient.edadAnos} unit="años" />
            <InfoItem icon={Network} label="Sector" value={patient.sector || 'Sin Sector'} />
            <InfoItem icon={FileText} label="RUT" value={patient.rut} />
        </div>
        
        {chronicDiagnoses.length > 0 && (
            <div className="space-y-3">
                <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5" />
                    Diagnósticos Crónicos (PSCV)
                </h4>
                <div className="grid grid-cols-2 gap-2">
                    {chronicDiagnoses.map(c => (
                        <div key={c.name} className={cn("flex flex-col items-center justify-center p-2 rounded-xl border-2 shadow-sm text-center", c.bg, c.border)}>
                            <c.icon className={cn("h-5 w-5 mb-1", c.color)} />
                            <span className={cn("text-[10px] font-black uppercase tracking-tight", c.color)}>{c.name}</span>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {patient.medications && patient.medications.length > 0 && (
            <div className="space-y-3">
                <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                    <Pill className="h-3.5 w-3.5" /> Tratamiento Farmacológico
                </h4>
                <div className="flex flex-wrap gap-1.5 p-3 bg-primary/5 rounded-xl border border-primary/10 border-dashed">
                    {patient.medications.map((med, i) => (
                        <Badge key={i} variant="outline" className="text-[9px] py-1 px-2.5 bg-background border-primary/20 text-primary font-black uppercase tracking-tight shadow-sm">
                            {med}
                        </Badge>
                    ))}
                </div>
            </div>
        )}

        <Separator />
        
        <div className="space-y-3">
            <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Estado de Compensación</h4>
            <CompensationStatus label="P. Arterial" data={patient.compensationHTA} />
            <CompensationStatus label="HbA1c" data={patient.compensationDM2} />
        </div>

        <Separator />

        <div className="space-y-3">
            <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <Zap className="h-3.5 w-3.5" /> Exámenes de Vigencia
            </h4>
            <div className="grid gap-2">
                <VigenciaItem label="Fondo de Ojo" data={patient.vigencias?.fondoOjo} icon={Eye} />
                <VigenciaItem label="ECG" data={patient.vigencias?.ecg} icon={Activity} />
                <VigenciaItem label="RAC (Urina)" data={patient.vigencias?.rac} icon={FlaskConical} />
                <VigenciaItem label="Eval. Pie Diabético" data={patient.vigencias?.pieDiabetico} icon={Footprints} />
                <VigenciaItem label="Curación" data={patient.vigencias?.curacion} icon={Thermometer} />
            </div>

            {patient.footEvaluation && (
                 <div className="flex items-center gap-3 p-3 mt-2 bg-orange-50 border border-orange-200 rounded-xl shadow-sm">
                     <Footprints className="h-5 w-5 text-orange-600 shrink-0" />
                     <div className="flex flex-col">
                         <span className="text-[9px] uppercase font-black tracking-widest text-orange-800">Categorización Pie</span>
                         <span className="font-black text-sm text-orange-700">{patient.footEvaluation}</span>
                     </div>
                 </div>
            )}
        </div>

        <div className="space-y-4 bg-purple-500/5 p-4 rounded-xl border border-purple-500/10">
             <div className="flex items-center gap-2 mb-2">
                <BrainCircuit className="h-4 w-4 text-purple-600" />
                <h4 className="font-black text-[10px] uppercase tracking-widest text-purple-600">Predicciones FASE 3 (Heurística)</h4>
             </div>
             <div className="space-y-4">
                 <div className="space-y-1.5">
                     <div className="flex justify-between text-[11px] font-bold">
                         <span className="text-muted-foreground uppercase tracking-tight">Riesgo ACV / IAM (12m)</span>
                         <span className={cn(cvRisk > 60 ? "text-destructive font-black" : "text-amber-600")}>{cvRisk}%</span>
                     </div>
                      <div className="w-full bg-muted rounded-full h-2 overflow-hidden flex shadow-inner">
                          <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${cvRisk}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={cn("h-full", cvRisk > 60 ? "bg-destructive" : cvRisk > 30 ? "bg-amber-500" : "bg-emerald-500")} 
                          />
                      </div>


                 </div>
                 <div className="space-y-1.5">
                     <div className="flex justify-between text-[11px] font-bold">
                         <span className="text-muted-foreground uppercase tracking-tight">Probabilidad de Abandono</span>
                         <span className={cn(churnRisk > 70 ? "text-destructive font-black" : "text-amber-600")}>{churnRisk}%</span>
                     </div>
                      <div className="w-full bg-muted rounded-full h-2 overflow-hidden flex shadow-inner">
                          <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${churnRisk}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={cn("h-full", churnRisk > 70 ? "bg-destructive" : "bg-amber-500")} 
                          />
                      </div>


                 </div>
             </div>
        </div>

        <Separator />

        <div className="space-y-4">
             <div className="flex items-center justify-between">
                <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Agenda de Controles</h4>
                <Badge variant="outline" className="text-[9px] font-black tracking-tighter uppercase">Riesgo {patient.riskLevel}</Badge>
             </div>
             
             <div className="grid gap-3">
                <InfoItem icon={Stethoscope} label="Próximo Médico" value={formatDateLiteral(patient.nextControls?.medico) || "No programado"} className={!patient.nextControls?.medico ? "opacity-40" : "bg-primary/5 p-2 rounded-lg border border-primary/10"} />
                <InfoItem icon={Calendar} label="Próxima Enfermera" value={formatDateLiteral(patient.nextControls?.enfermera) || "No programada"} className={!patient.nextControls?.enfermera ? "opacity-40" : "bg-accent/5 p-2 rounded-lg border border-accent/10"} />
                <InfoItem icon={Apple} label="Próxima Nutricionista" value={formatDateLiteral(patient.nextControls?.nutricionista) || "No programada"} className={!patient.nextControls?.nutricionista ? "opacity-40" : "bg-muted p-2 rounded-lg border border-dashed"} />
             </div>
        </div>

         {isAdmin && (
             <div className="pt-4 mt-6 border-t border-destructive/20 flex justify-end">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" className="text-[10px] uppercase font-black tracking-widest bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 transition-colors">
                      Anonimizar (19.628)
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="border-destructive/30">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-destructive flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5" /> Confirmar Anonimización Absoluta
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-sm font-medium">
                        Esta acción es <strong>IRREVERSIBLE</strong>. El nombre del paciente se borrará para siempre de la base de datos y será reemplazado por un marcador anónimo, destruyendo también su RUT.
                        Sus presiones arteriales y exámenes se mantendrán para preservar la estadística del Minsal, pero nadie podrá saber nunca más a quién le pertenecían.
                        <br/><br/>
                        ¿Estás seguro de ejercer el Derecho al Olvido legal sobre esta ficha médica?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={handleAnonymize} className="bg-destructive text-white hover:bg-red-800">
                        Proceder con Anonimización
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
             </div>
         )}
      </CardContent>
    </Card>
  );
}
