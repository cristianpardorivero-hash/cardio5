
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
  Power, Apple, Info, Waves, Scale, Flame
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
  const mainComorbidities = [
    { name: 'Hipertensión', icon: HeartPulse, color: 'text-red-500', bg: 'bg-red-50' },
    { name: 'Diabetes', icon: Droplet, color: 'text-amber-500', bg: 'bg-amber-50' },
    { name: 'Dislipidemia', icon: Waves, color: 'text-blue-500', bg: 'bg-blue-50' },
    { name: 'Obesidad', icon: Scale, color: 'text-orange-500', bg: 'bg-orange-50' }
  ].filter(c => patient.comorbidities?.includes(c.name));

  const otherComorbidities = patient.comorbidities?.filter(c => 
    !['Hipertensión', 'Diabetes', 'Dislipidemia', 'Obesidad'].includes(c)
  );
  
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
        
        {/* Diagnósticos Crónicos Principales (Diabetes, HTA, etc) */}
        {mainComorbidities.length > 0 && (
            <div className="space-y-3">
                <h4 className="font-semibold text-sm flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    Diagnósticos Crónicos
                </h4>
                <div className="grid grid-cols-1 gap-2">
                    {mainComorbidities.map(c => (
                        <div key={c.name} className={cn("flex items-center gap-3 p-2 rounded-lg border", c.bg)}>
                            <c.icon className={cn("h-4 w-4", c.color)} />
                            <span className="text-xs font-bold uppercase">{c.name}</span>
                        </div>
                    ))}
                </div>
            </div>
        )}
        <Separator />
        
        <div className="space-y-3">
            <h4 className="font-semibold text-sm">Estado de Compensación</h4>
            <CompensationStatus label="P. Arterial" data={patient.compensationHTA} />
            <CompensationStatus label="Diabetes" data={patient.compensationDM2} />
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
                    value={formatDateLiteral(patient.nextControls?.medico) || "No asignado"} 
                    className={!patient.nextControls?.medico ? "opacity-40" : ""}
                />
                <InfoItem 
                    icon={Calendar} 
                    label="Enfermera" 
                    value={formatDateLiteral(patient.nextControls?.enfermera) || "No asignada"} 
                    className={!patient.nextControls?.enfermera ? "opacity-40" : ""}
                />
                <InfoItem 
                    icon={Apple} 
                    label="Nutricionista" 
                    value={formatDateLiteral(patient.nextControls?.nutricionista) || "No asignada"} 
                    className={!patient.nextControls?.nutricionista ? "opacity-40" : ""}
                />
             </div>
             
             {patient.nextControls?.basedOn?.lastDate && (
                 <div className="flex items-start gap-2 p-2 bg-muted/30 rounded-md border border-dashed">
                    <Info className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                    <p className="text-[10px] text-muted-foreground italic">
                        Calculado en base a último control de {patient.nextControls.basedOn.lastType === 'MEDICO' ? 'Médico' : 'Enfermera'} el {formatDateLiteral(patient.nextControls.basedOn.lastDate)}
                    </p>
                 </div>
             )}
        </div>
        <Separator />
        
        {otherComorbidities && otherComorbidities.length > 0 && (
            <div className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground">Otras Condiciones</h4>
                <div className="flex flex-wrap gap-2">
                    {otherComorbidities.map(c => (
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
