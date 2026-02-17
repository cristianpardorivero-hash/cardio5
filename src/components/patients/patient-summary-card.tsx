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
import { User, Cake, AlertTriangle, ShieldCheck, ShieldAlert, HeartPulse, Droplet, Calendar, Stethoscope, Activity } from "lucide-react";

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

    return (
        <div className="flex items-start gap-3">
             {data.status === 'Compensado' && <ShieldCheck className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />}
             {data.status === 'No Compensado' && <ShieldAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />}
             {data.status === 'Sin Datos' && <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />}
            <div className="flex-1">
                <p className="font-semibold text-sm">{label}: {data.status}</p>
                <p className="text-xs text-muted-foreground">
                    {data.status !== 'Sin Datos' && `Valor: ${data.value?.toFixed(1) || 'N/A'} (Meta: ${data.goal}) el ${new Date(data.date!).toLocaleDateString('es-CL')}`}
                </p>
            </div>
        </div>
    )
}

export function PatientSummaryCard({ patient }: PatientSummaryCardProps) {
  const avatar = getAvatarById(patient.avatarId);

  const getRiskVariant = (risk?: string): "destructive" | "secondary" | "default" => {
    if (risk === "Alto" || risk === "Muy Alto") return "destructive";
    if (risk === "Medio") return "secondary";
    return "default";
  };
  
  return (
    <Card className="sticky top-20">
      <CardHeader className="items-center text-center">
        {avatar && (
          <Image
            src={avatar.imageUrl}
            alt={`Avatar de ${patient.nombre}`}
            width={96}
            height={96}
            className="rounded-full"
            data-ai-hint={avatar.imageHint}
          />
        )}
        <CardTitle className="text-2xl">{patient.nombre}</CardTitle>
        <CardDescription>
            {patient.riskLevel && (
                <Badge variant={getRiskVariant(patient.riskLevel)}>Riesgo {patient.riskLevel}</Badge>
            )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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
