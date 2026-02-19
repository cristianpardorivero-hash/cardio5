
"use client";

import type { Patient } from "@/lib/types";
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
  Power, Apple, Info, Waves, Scale
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useFirestore } from "@/firebase";
import { doc } from "firebase/firestore";
import { updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type PatientSummaryCardProps = {
  patient: Patient;
};

/** Helper to display dates without timezone shifts */
const formatDateLiteral = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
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
        <p className="font-medium">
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
                    <p className="font-semibold text-sm">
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

export function PatientSummaryCard({ patient }: PatientSummaryCardProps) {
  const avatar = getAvatarById(patient.avatarId);
  const firestore = useFirestore();
  const { toast } = useToast();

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

  // Identificar diagnósticos crónicos principales para mostrarlos de forma destacada
  const chronicDiagnoses = [
    { name: 'Hipertensión', icon: HeartPulse, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100' },
    { name: 'Diabetes', icon: Droplet, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
    { name: 'Dislipidemia', icon: Waves, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
    { name: 'Obesidad', icon: Scale, color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100' }
  ].filter(c => patient.comorbidities?.includes(c.name));

  const otherComorbidities = patient.comorbidities?.filter(c => 
    !['Hipertensión', 'Diabetes', 'Dislipidemia', 'Obesidad'].includes(c)
  );
  
  return (
    <Card className="sticky top-20 shadow-lg border-2">
      <CardHeader className="items-center text-center pb-2">
        {avatar && (
          <div className="relative">
            <Image
              src={avatar.imageUrl}
              alt={`Avatar de ${patient.nombre}`}
              width={96}
              height={96}
              className={cn("rounded-full border-4 shadow-sm", patient.status === 'Inactivo' ? "grayscale opacity-50" : "border-primary/10")}
              data-ai-hint={avatar.imageHint}
            />
            {patient.status === 'Inactivo' && (
              <Badge className="absolute bottom-0 right-0 bg-muted-foreground">Inactivo</Badge>
            )}
          </div>
        )}
        <CardTitle className="text-2xl mt-4 font-black">{patient.nombre}</CardTitle>
        <CardDescription className="flex flex-col items-center gap-3 mt-2">
            {patient.riskLevel && (
                <Badge variant={getRiskVariant(patient.riskLevel)} className="px-4 py-1 font-bold text-sm uppercase tracking-wider">
                    Riesgo {patient.riskLevel}
                </Badge>
            )}
            <div className="flex items-center gap-3 bg-muted/40 px-4 py-2 rounded-full border shadow-inner">
                <Label htmlFor="status-toggle" className="text-[10px] font-black uppercase tracking-widest cursor-pointer">Estado Activo</Label>
                <Switch 
                  id="status-toggle" 
                  checked={patient.status !== 'Inactivo'} 
                  onCheckedChange={handleStatusToggle}
                />
            </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-4">
        {patient.status === 'Inactivo' && (
          <div className="p-3 bg-muted border rounded-lg text-xs text-muted-foreground flex items-start gap-2 animate-pulse">
            <Power className="h-4 w-4 shrink-0 mt-0.5" />
            <p><strong>Paciente Inactivo:</strong> Indicadores pausados y fuera de agenda.</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
            <InfoItem icon={User} label="Sexo" value={patient.sexo} />
            <InfoItem icon={Cake} label="Edad" value={patient.edadAnos} unit="años" />
        </div>
        
        {/* SECCIÓN DE DIAGNÓSTICOS CRÓNICOS (SOLICITADOS POR EL USUARIO) */}
        {chronicDiagnoses.length > 0 && (
            <div className="space-y-3">
                <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5" />
                    Condiciones de Base (PSCV)
                </h4>
                <div className="grid grid-cols-1 gap-2">
                    {chronicDiagnoses.map(c => (
                        <div key={c.name} className={cn("flex items-center justify-between p-2.5 rounded-xl border-2 shadow-sm", c.bg, c.border)}>
                            <div className="flex items-center gap-3">
                                <c.icon className={cn("h-5 w-5", c.color)} />
                                <span className={cn("text-xs font-black uppercase tracking-tight", c.color)}>{c.name}</span>
                            </div>
                            <ShieldCheck className={cn("h-4 w-4 opacity-40", c.color)} />
                        </div>
                    ))}
                </div>
            </div>
        )}

        <Separator />
        
        <div className="space-y-4">
            <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Estado de Compensación</h4>
            <div className="space-y-3">
                <CompensationStatus label="Presión Arterial" data={patient.compensationHTA} />
                <CompensationStatus label="HbA1c (Diabetes)" data={patient.compensationDM2} />
            </div>
        </div>

        <Separator />

        <div className="space-y-4">
             <div className="flex items-center justify-between">
                <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Calendario de Controles</h4>
                <Badge variant="outline" className="text-[9px] font-black tracking-tighter uppercase">Riesgo {patient.riskLevel}</Badge>
             </div>
             
             <div className="grid gap-4">
                <InfoItem 
                    icon={Stethoscope} 
                    label="Próximo Médico" 
                    value={formatDateLiteral(patient.nextControls?.medico) || "No programado"} 
                    className={!patient.nextControls?.medico ? "opacity-40" : "bg-primary/5 p-2 rounded-lg border border-primary/10"}
                />
                <InfoItem 
                    icon={Calendar} 
                    label="Próxima Enfermera" 
                    value={formatDateLiteral(patient.nextControls?.enfermera) || "No programada"} 
                    className={!patient.nextControls?.enfermera ? "opacity-40" : "bg-accent/5 p-2 rounded-lg border border-accent/10"}
                />
                <InfoItem 
                    icon={Apple} 
                    label="Próxima Nutricionista" 
                    value={formatDateLiteral(patient.nextControls?.nutricionista) || "No programada"} 
                    className={!patient.nextControls?.nutricionista ? "opacity-40" : "bg-muted p-2 rounded-lg border border-dashed"}
                />
             </div>
             
             {patient.nextControls?.basedOn?.lastDate && (
                 <div className="flex items-start gap-2 p-2 bg-muted/30 rounded-md border border-dashed">
                    <Info className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                    <p className="text-[9px] text-muted-foreground leading-tight italic">
                        Cálculo basado en último control de {patient.nextControls.basedOn.lastType === 'MEDICO' ? 'Médico' : 'Enfermera'} el {formatDateLiteral(patient.nextControls.basedOn.lastDate)}
                    </p>
                 </div>
             )}
        </div>

        {otherComorbidities && otherComorbidities.length > 0 && (
            <>
                <Separator />
                <div className="space-y-2">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Otros Antecedentes</h4>
                    <div className="flex flex-wrap gap-2">
                        {otherComorbidities.map(c => (
                            <Badge key={c} variant="outline" className="gap-1.5 pl-1.5 font-bold text-[10px] py-1">
                                <Activity className="h-3 w-3 text-primary" />
                                {c}
                            </Badge>
                        ))}
                    </div>
                </div>
            </>
        )}
      </CardContent>
    </Card>
  );
}
