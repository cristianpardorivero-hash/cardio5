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
import { User, Cake, AlertTriangle, ShieldCheck, ShieldAlert, HeartPulse, Droplet, Calendar, Stethoscope, Activity, Power } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useFirestore } from "@/firebase";
import { doc } from "firebase/firestore";
import { updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { differenceInMonths } from "date-fns";

type PatientSummaryCardProps = {
  patient: Patient;
};

function InfoItem({
  icon: Icon,
  label,
  value,
  unit,
}: {
  icon: React.ElementType;
  label: string;
  value?: string | number | null;
  unit?: string;
}) {
    if (value === null || value === undefined) return null;
  return (
    <div className="flex items-center gap-4">
      <Icon className="h-5 w-5 text-muted-foreground" />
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

    const hasData = data.value != null || data.date != null;
    
    // Solo mostramos "Vencido" si el estado es "Sin Datos" Y realmente han pasado 12 meses o más
    const monthsSince = data.date ? differenceInMonths(new Date(), new Date(data.date)) : 0;
    const isExpired = data.status === 'Sin Datos' && hasData && monthsSince >= 12;

    return (
        <div className="flex items-start gap-3">
             {data.status === 'Compensado' && <ShieldCheck className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />}
             {data.status === 'No Compensado' && <ShieldAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />}
             {data.status === 'Sin Datos' && <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />}
            <div className="flex-1">
                <p className="font-semibold text-sm">
                    {label}: {data.status}
                    {isExpired && (
                        <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter border border-amber-200">
                            Vencido
                        </span>
                    )}
                </p>
                {hasData && (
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
    if (risk === "Alto" || risk === "Muy Alto") return "destructive";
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
            <p>Este paciente está <strong>Inactivo</strong>. Sus indicadores no se contabilizan y no se programarán nuevas citas automáticas.</p>
          </div>
        )}

        <InfoItem icon={User} label="Sexo" value={patient.sexo} />
        <InfoItem icon={Cake} label="Edad" value={patient.edadAnos} unit="años" />
        <Separator />
        
        <div className="space-y-3">
            <h4 className="font-semibold text-sm">Estado de Compensación</h4>
            <CompensationStatus label="P. Arterial" data={patient.compensationHTA} icon={HeartPulse} />
            <CompensationStatus label="Diabetes" data={patient.compensationDM2} icon={Droplet} />
        </div>
        <Separator />

        <div className="space-y-3">
             <h4 className="font-semibold text-sm">Próximo Control</h4>
             <InfoItem icon={Calendar} label="Fecha" value={patient.nextAppointment?.date ? new Date(patient.nextAppointment.date).toLocaleDateString('es-CL') : "No calculado"} />
             <InfoItem icon={Stethoscope} label="Profesional" value={patient.nextAppointment?.professional || "No calculado"} />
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
