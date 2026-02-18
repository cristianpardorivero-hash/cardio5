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
import { User, Cake, AlertTriangle, ShieldCheck, ShieldAlert, HeartPulse, Droplet, Calendar, Stethoscope, Activity, Power, Apple, Info } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useFirestore } from "@/firebase";
import { doc } from "firebase/firestore";
import { updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { differenceInMonths, isAfter, startOfDay } from 'date-fns';

type PatientSummaryCardProps = {
  patient: Patient;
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

const CompensationStatus = ({ label, data, icon: Icon }: {label: string, data: Patient['compensationHTA'], icon: React.ElementType}) => {
    if (!data) return null;
    
    // Determinamos si el dato está realmente vencido (más de 12 meses)
    let isExpired = false;
    if (data.date) {
        const examDate = startOfDay(new Date(data.date));
        const today = startOfDay(new Date());
        // Ajuste para simulación: si el dato es de 2026, lo consideramos vigente
        if (isAfter(examDate, today)) {
             isExpired = false;
        } else {
             isExpired = Math.abs(differenceInMonths(today, examDate)) >= 12;
        }
    }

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
                    {isExpired && (
                        <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter border border-amber-200">
                            Vencido
                        </span>
                    )}
                </div>
                {(data.value != null || data.date != null) && (
                    <p className="text-xs text-muted-foreground">
                        {`Valor: ${data.value?.toFixed(1) || 'N/A'}${data.value2 ? '/' + data.value2 : ''} (Meta: ${data.goal}) el ${data.date ? new Date(data.date).toLocaleDateString('es-CL') : 'N/A'}`}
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
  
  return (
    <Card className="sticky top-20">
      <CardHeader className="items-center text-center">
        {avatar && (
          <div className="relative">
            <Image
              src={avatar.imageUrl}
              alt={`Avatar de ${patient.nombre}`}
              width={96}
              height={96}
              className={cn("rounded-full border-4", patient.status === 'Inactivo' ? "grayscale opacity-50" : "border-primary/10")}
              data-ai-hint={avatar.imageHint}
            />
            {patient.status === 'Inactivo' && (
              <Badge className="absolute bottom-0 right-0 bg-muted-foreground">Inactivo</Badge>
            )}
          </div>
        )}
        <CardTitle className="text-2xl mt-4">{patient.nombre}</CardTitle>
        <CardDescription className="flex flex-col items-center gap-2 mt-2">
            {patient.riskLevel && (
                <Badge variant={getRiskVariant(patient.riskLevel)}>Riesgo {patient.riskLevel}</Badge>
            )}
            <div className="flex items-center gap-2 mt-2 bg-muted/50 px-3 py-1.5 rounded-full border">
                <Label htmlFor="status-toggle" className="text-xs font-bold cursor-pointer">PACIENTE ACTIVO</Label>
                <Switch 
                  id="status-toggle" 
                  checked={patient.status !== 'Inactivo'} 
                  onCheckedChange={handleStatusToggle}
                />
            </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {patient.status === 'Inactivo' && (
          <div className="p-3 bg-muted border rounded-lg text-xs text-muted-foreground flex items-start gap-2">
            <Power className="h-4 w-4 shrink-0 mt-0.5" />
            <p>Este paciente está <strong>Inactivo</strong>. Sus indicadores no se contabilizan y no se programarán nuevas citas.</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
            <InfoItem icon={User} label="Sexo" value={patient.sexo} />
            <InfoItem icon={Cake} label="Edad" value={patient.edadAnos} unit="años" />
        </div>
        <Separator />
        
        <div className="space-y-3">
            <h4 className="font-semibold text-sm">Estado de Compensación</h4>
            <CompensationStatus label="P. Arterial" data={patient.compensationHTA} icon={HeartPulse} />
            <CompensationStatus label="Diabetes" data={patient.compensationDM2} icon={Droplet} />
        </div>
        <Separator />

        <div className="space-y-4">
             <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm">Próximos Controles</h4>
                <Badge variant="outline" className="text-[10px] uppercase">Riesgo {patient.riskLevel}</Badge>
             </div>
             
             <div className="grid gap-3">
                <InfoItem 
                    icon={Stethoscope} 
                    label="Médico" 
                    value={patient.nextControls?.medico ? new Date(patient.nextControls.medico).toLocaleDateString('es-CL') : "No asignado"} 
                    className={!patient.nextControls?.medico ? "opacity-40" : ""}
                />
                <InfoItem 
                    icon={Calendar} 
                    label="Enfermera" 
                    value={patient.nextControls?.enfermera ? new Date(patient.nextControls.enfermera).toLocaleDateString('es-CL') : "No asignada"} 
                    className={!patient.nextControls?.enfermera ? "opacity-40" : ""}
                />
                <InfoItem 
                    icon={Apple} 
                    label="Nutricionista" 
                    value={patient.nextControls?.nutricionista ? new Date(patient.nextControls.nutricionista).toLocaleDateString('es-CL') : "No asignada"} 
                    className={!patient.nextControls?.nutricionista ? "opacity-40" : ""}
                />
             </div>
             
             {patient.nextControls?.basedOn?.lastDate && (
                 <div className="flex items-start gap-2 p-2 bg-muted/30 rounded-md border border-dashed">
                    <Info className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                    <p className="text-[10px] text-muted-foreground italic">
                        Calculado en base a último control de {patient.nextControls.basedOn.lastType === 'MEDICO' ? 'Médico' : 'Enfermera'} el {new Date(patient.nextControls.basedOn.lastDate).toLocaleDateString('es-CL')}
                    </p>
                 </div>
             )}
        </div>
        <Separator />
        
        {patient.comorbidities && patient.comorbidities.length > 0 && (
            <div className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground">Condiciones de Base</h4>
                <div className="flex flex-wrap gap-2">
                    {patient.comorbidities.map(c => (
                        <Badge key={c} variant="outline" className="gap-1.5 pl-1.5 font-normal">
                            <Activity className="h-3 w-3" />
                            {c}
                        </Badge>
                    ))}
                </div>
            </div>
        )}
      </CardContent>
    </Card>
  );
}
