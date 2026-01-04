import type { Patient } from "@/lib/types";
import { getAvatarById } from "@/lib/placeholder-images";
import Image from "next/image";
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
  User,
  Cake,
  Heart,
  Weight,
  Ruler,
  BarChart3,
  Droplets,
  TestTube2,
  Thermometer,
  Activity,
  Biohazard,
  Cigarette,
  AlertTriangle,
  Sofa,
  PersonStanding,
  FlaskConical,
  Beaker,
  Filter,
  Scaling,
  ClipboardList,
} from "lucide-react";
import { RiskAnalysis } from "./risk-analysis";

type PatientProfileProps = {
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
  if (value === undefined || value === null || value === '') {
    return null;
  }
  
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

export function PatientProfile({ patient }: PatientProfileProps) {
  const avatar = getAvatarById(patient.avatarId);

  const conditionBadges = [
    { condition: patient.diabetes, label: 'Diabetes', icon: Biohazard },
    { condition: patient.hipertension, label: 'Hipertensión', icon: Activity },
    { condition: patient.tabaquismo, label: 'Tabaquismo', icon: Cigarette },
    { condition: patient.sedentarismo, label: 'Sedentarismo', icon: Sofa },
    { condition: patient.obesidad, label: 'Obesidad', icon: PersonStanding },
    { condition: patient.dislipidemia, label: 'Dislipidemia', icon: FlaskConical },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-1 space-y-6">
        <Card>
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
            <CardDescription>{patient.diagnostico1 || 'Sin diagnóstico principal'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoItem icon={User} label="Sexo" value={patient.sexo} />
            <InfoItem icon={Cake} label="Edad" value={patient.edadAnos} unit="años" />
             <Separator />
            <div className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground">Condiciones y Hábitos</h4>
                <div className="flex flex-wrap gap-2">
                    {conditionBadges.filter(b => b.condition).map(badge => (
                        <Badge key={badge.label} variant="secondary" className="gap-1.5 pl-1.5">
                            <badge.icon className="h-3.5 w-3.5" />
                            {badge.label}
                        </Badge>
                    ))}
                    {!conditionBadges.some(b => b.condition) && <p className="text-sm text-muted-foreground">Ninguna registrada</p>}
                </div>
            </div>
          </CardContent>
        </Card>
         <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Análisis de Riesgo IA
                </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-muted-foreground mb-4">Utilice la IA para analizar los datos históricos del paciente e identificar posibles factores de riesgo.</p>
                <RiskAnalysis patient={patient} />
            </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Métricas Vitales</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
            <InfoItem icon={Weight} label="Peso" value={patient.pesoKg} unit="kg" />
            <InfoItem icon={Ruler} label="Talla" value={patient.tallaCm} unit="cm" />
            <InfoItem icon={BarChart3} label="IMC" value={patient.imc?.toFixed(1)} />
            <InfoItem
              icon={Heart}
              label="Presión Arterial"
              value={patient.presionSistolica && patient.presionDiastolica ? `${patient.presionSistolica} / ${patient.presionDiastolica}` : undefined}
              unit="mmHg"
            />
            <InfoItem
              icon={Thermometer}
              label="Glicemia"
              value={patient.glicemia}
              unit="mg/dL"
            />
             <InfoItem
              icon={AlertTriangle}
              label="Riesgo Cardiovascular"
              value={patient.riesgoCardiovascular}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resultados de Laboratorio (Lípidos)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
            <InfoItem
              icon={TestTube2}
              label="Colesterol Total"
              value={patient.colesterolTotal}
              unit="mg/dL"
            />
            <InfoItem
              icon={TestTube2}
              label="Colesterol HDL"
              value={patient.colesterolHDL}
              unit="mg/dL"
            />
            <InfoItem
              icon={TestTube2}
              label="Colesterol LDL"
              value={patient.colesterolLDL}
              unit="mg/dL"
            />
            <InfoItem
              icon={Droplets}
              label="Triglicéridos"
              value={patient.trigliceridos}
              unit="mg/dL"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resultados Renales y de Diabetes</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
             <InfoItem
                icon={Beaker}
                label="Hemoglobina Glicosilada"
                value={patient.resultadoHemoglobinaGlicosilada?.toFixed(1)}
                unit="%"
             />
             <InfoItem
                icon={FlaskConical}
                label="Creatinina"
                value={patient.creatinina}
                unit="mg/dL"
             />
             <InfoItem
                icon={Filter}
                label="VFG"
                value={patient.velocidadFiltracionGlomerular}
                unit="ml/min/1.73m²"
             />
              <InfoItem
                icon={Scaling}
                label="RAC"
                value={patient.razonAlbuminaCreatinina}
                unit="mg/g"
             />
             <InfoItem
                icon={ClipboardList}
                label="Pauta ERC"
                value={patient.pautaDeteccionEnfermedadRenalCronica}
             />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
