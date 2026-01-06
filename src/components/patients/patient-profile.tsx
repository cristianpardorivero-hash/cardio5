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
  User, Cake, Heart, Weight, Ruler, BarChart3, Droplets, TestTube2, Thermometer,
  Activity, Biohazard, Cigarette, AlertTriangle, Sofa, PersonStanding, FlaskConical,
  Beaker, Filter, Scaling, ClipboardList, Pill, Stethoscope, Syringe, HeartPulse,
  Footprints, Brain, Eye, ShieldAlert, ShieldCheck, HeartCrack, VenetianMask, FileWarning, Dna, CheckCircle, XCircle, FileClock, CalendarClock
} from "lucide-react";
import { RiskAnalysis } from "./risk-analysis";

type PatientProfileProps = {
  patient: Patient;
};

const normalizeStr = (val: any): string => {
    return String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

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
  const displayValue = value ?? 'N/A';

  if (displayValue === 'N/A' || displayValue === '') {
    return null;
  }
  
  return (
    <div className="flex items-start gap-4">
      <Icon className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-medium">
          {displayValue} {unit ?? ''}
        </p>
      </div>
    </div>
  );
}

function BooleanInfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value?: boolean | string | null;
}) {
  const isTrue = value === true || normalizeStr(value) === 'si' || normalizeStr(value) === label.toLowerCase();
  
  if (!value) {
    return null;
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {isTrue ? (
        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
      ) : (
        <XCircle className="h-4 w-4 text-destructive shrink-0" />
      )}
      <span className={isTrue ? "" : "text-muted-foreground"}>{label}</span>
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
  
  const treatments = [
      { label: "Protocolo HEARTS", value: patient.usandoProtocoloHearts, icon: Stethoscope },
      { label: "Hipoglicemiantes Orales", value: patient.hipoglicemiantesOrales, icon: Pill },
      { label: "Enalapril / Losartán", value: patient.enalaprilLosartan, icon: HeartPulse },
      { label: "Insulina", value: patient.insulina, icon: Syringe },
      { label: "Estatina", value: patient.estatina, icon: Pill },
      { label: "Ácido Acetilsalicílico", value: patient.acidoAcetilsalicilico, icon: Pill },
      { label: "Otros Antihipertensivos", value: patient.otrosAntihipertensivos, icon: Pill },
  ];

  const complications = [
      { label: "Hipoglicemia (3 episodios/año)", value: patient.hipoglicemiaEpisodios, icon: FileWarning },
      { label: "Retinopatía Diabética", value: patient.retinopatiaDiabetica, icon: Eye },
      { label: "Antecedentes de Infarto (IAM)", value: patient.antecedentesInfarto, icon: HeartCrack },
      { label: "Úlcera Activa Pie Diabético", value: patient.ulceraActivaPieDiabetico, icon: Footprints },
      { label: "Nefropatía", value: patient.nefropatia, icon: Dna },
      { label: "Enf. Arterial Periférica", value: patient.enfermedadArterialPeriferica, icon: Activity },
      { label: "Paciente Amputado Pie Diabético", value: patient.pacienteAmputadoPieDiabetico, icon: Footprints },
      { label: "Neuropatía Diabética Sensitiva", value: patient.neuropatiaDiabeticaSensitiva, icon: VenetianMask },
      { label: "Insuficiencia Cardíaca", value: patient.insuficienciaCardiaca, icon: HeartCrack },
      { label: "Antec. Enf. CV Aterosclerótica", value: patient.antecEnfCardioVascularAterosclerotica, icon: ShieldAlert },
      { label: "Sin Complicaciones", value: patient.sinComplicaciones, icon: ShieldCheck },
      { label: "Úlcera Venosa Activa", value: patient.ulceraVenosaActiva, icon: Footprints },
      { label: "ACV Isquémico", value: patient.accidenteCerebroVascularIsquemico, icon: Brain },
      { label: "ACV Hemorrágico", value: patient.accidenteCerebroVascularHemorragico, icon: Brain },
  ];
  
  const hasTreatments = treatments.some(t => t.value);
  const hasComplications = complications.some(c => c.value);
  const activeConditions = conditionBadges.filter(b => normalizeStr(b.condition) === normalizeStr(b.label));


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
            <InfoItem icon={PersonStanding} label="Estado Nutricional" value={patient.estadoNutricional} />
             <Separator />
            <div className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground">Condiciones y Hábitos</h4>
                <div className="flex flex-wrap gap-2">
                    {activeConditions.length > 0 ? (
                      activeConditions.map(badge => (
                        <Badge key={badge.label} variant="secondary" className="gap-1.5 pl-1.5">
                            <badge.icon className="h-3.5 w-3.5" />
                            {badge.label}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">Ninguna registrada</p>
                    )}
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
            <InfoItem icon={Ruler} label="Circunferencia Cintura" value={patient.circunferenciaCintura} unit="cm" />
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
              icon={Thermometer}
              label="Glicemia Postprandial"
              value={patient.glicemiaPostprandial}
              unit="mg/dL"
            />
             <InfoItem
              icon={AlertTriangle}
              label="Riesgo Cardiovascular"
              value={patient.riesgoCardiovascular}
            />
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
            <Card>
            <CardHeader>
                <CardTitle>Resultados de Laboratorio</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <InfoItem icon={TestTube2} label="Colesterol Total" value={patient.colesterolTotal} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol HDL" value={patient.colesterolHDL} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol LDL" value={patient.colesterolLDL} unit="mg/dL" />
                <InfoItem icon={Droplets} label="Triglicéridos" value={patient.trigliceridos} unit="mg/dL" />
                <Separator />
                <InfoItem icon={Beaker} label="Hemoglobina Glicosilada" value={patient.resultadoHemoglobinaGlicosilada?.toFixed(1)} unit="%" />
                <InfoItem icon={FlaskConical} label="Creatinina" value={patient.creatinina} unit="mg/dL" />
                <InfoItem icon={Beaker} label="Albúmina" value={patient.albumina} unit="g/dL" />
                <InfoItem icon={Filter} label="VFG" value={patient.velocidadFiltracionGlomerular} unit="ml/min/1.73m²" />
                <InfoItem icon={Scaling} label="RAC" value={patient.razonAlbuminaCreatinina} unit="mg/g" />
                <Separator />
                <InfoItem icon={ClipboardList} label="Pauta ERC" value={patient.pautaDeteccionEnfermedadRenalCronica} />
                <InfoItem icon={Eye} label="Vigencia Fondo de Ojo" value={patient.vigenciaFondoOjo} />
                <InfoItem icon={FileClock} label="Último ECG" value={patient.fechaUltimoElectrocardiograma} />
                <InfoItem icon={CalendarClock} label="Último RAC" value={patient.fechaUltimoRAC} />
                <InfoItem icon={FileClock} label="Último Holter" value={patient.fechaUltimoHolter} />
            </CardContent>
            </Card>

            {hasTreatments && (
                <Card>
                <CardHeader><CardTitle>Tratamientos</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                    {treatments.map(item => <BooleanInfoItem key={item.label} {...item} />)}
                </CardContent>
                </Card>
            )}
        </div>

        {hasComplications && (
            <Card>
            <CardHeader><CardTitle>Complicaciones y Antecedentes</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                {complications.map(item => <BooleanInfoItem key={item.label} {...item} />)}
            </CardContent>
            </Card>
        )}
      </div>
    </div>
  );
}
