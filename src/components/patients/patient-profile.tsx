import type { Patient } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  User, Cake, Heart, Weight, Ruler, BarChart3, Droplets, TestTube2, Thermometer,
  Activity, Biohazard, Cigarette, AlertTriangle, Sofa, PersonStanding, FlaskConical,
  Beaker, Filter, Scaling, ClipboardList, Pill, Stethoscope, Syringe, HeartPulse,
  Footprints, Brain, Eye, ShieldAlert, ShieldCheck, HeartCrack, VenetianMask, FileWarning, Dna, CheckCircle, XCircle, FileClock, CalendarClock, CalendarDays, UserMd
} from "lucide-react";

type AttentionCardProps = {
  patient: Patient; // En este contexto, 'patient' es una atención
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
    <div className="flex items-start gap-3">
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">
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
    <div className="flex items-center gap-2 text-sm">
      {isTrue ? (
        <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
      )}
      <span className={isTrue ? "text-xs" : "text-xs text-muted-foreground"}>{label}</span>
    </div>
  );
}


export function AttentionCard({ patient }: AttentionCardProps) {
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex justify-between items-center">
            <span>Atención del {patient.fechaAtencion}</span>
             <Badge variant="outline">{patient.tipoAtencion || 'No especificado'}</Badge>
        </CardTitle>
        <CardDescription className="flex items-center gap-2 !mt-2 text-xs">
            <UserMd className="h-3 w-3"/> 
            <span>{patient.funcionario || 'Profesional no registrado'}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
            <h4 className="font-semibold text-sm mb-4">Métricas Vitales</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InfoItem icon={Weight} label="Peso" value={patient.pesoKg} unit="kg" />
                <InfoItem icon={Ruler} label="Talla" value={patient.tallaCm} unit="cm" />
                <InfoItem icon={BarChart3} label="IMC" value={patient.imc?.toFixed(1)} />
                <InfoItem icon={Ruler} label="Circ. Cintura" value={patient.circunferenciaCintura} unit="cm" />
                <InfoItem
                icon={Heart}
                label="P. Arterial"
                value={patient.presionSistolica && patient.presionDiastolica ? `${patient.presionSistolica} / ${patient.presionDiastolica}` : undefined}
                unit="mmHg"
                />
                <InfoItem icon={Thermometer} label="Glicemia" value={patient.glicemia} unit="mg/dL" />
                <InfoItem icon={Thermometer} label="Glicemia Post." value={patient.glicemiaPostprandial} unit="mg/dL" />
                <InfoItem icon={AlertTriangle} label="Riesgo CV" value={patient.riesgoCardiovascular} />
            </div>
        </div>

         <div>
            <h4 className="font-semibold text-sm mb-4">Resultados de Laboratorio</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InfoItem icon={TestTube2} label="Colesterol Total" value={patient.colesterolTotal} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol HDL" value={patient.colesterolHDL} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol LDL" value={patient.colesterolLDL} unit="mg/dL" />
                <InfoItem icon={Droplets} label="Triglicéridos" value={patient.trigliceridos} unit="mg/dL" />
                <InfoItem icon={Beaker} label="Hb Glicosilada" value={patient.resultadoHemoglobinaGlicosilada?.toFixed(1)} unit="%" />
                <InfoItem icon={FlaskConical} label="Creatinina" value={patient.creatinina} unit="mg/dL" />
                <InfoItem icon={Beaker} label="Albúmina" value={patient.albumina} unit="g/dL" />
                <InfoItem icon={Filter} label="VFG" value={patient.velocidadFiltracionGlomerular} unit="ml/min/1.73m²" />
                <InfoItem icon={Scaling} label="RAC" value={patient.razonAlbuminaCreatinina} unit="mg/g" />
            </div>
        </div>
        
        <div className="grid md:grid-cols-2 gap-6">
            {hasTreatments && (
                <div className="space-y-4">
                    <h4 className="font-semibold text-sm">Tratamientos Indicados</h4>
                    <div className="space-y-2">
                        {treatments.map(item => <BooleanInfoItem key={item.label} {...item} />)}
                    </div>
                </div>
            )}
             {hasComplications && (
                <div className="space-y-4">
                    <h4 className="font-semibold text-sm">Complicaciones y Antecedentes</h4>
                    <div className="space-y-2">
                        {complications.map(item => <BooleanInfoItem key={item.label} {...item} />)}
                    </div>
                </div>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
