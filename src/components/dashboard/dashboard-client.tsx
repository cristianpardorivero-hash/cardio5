
"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Users,
  HeartPulse,
  Droplet,
  Target,
  Footprints,
  Activity,
  Biohazard,
  ShieldAlert,
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Badge } from "../ui/badge";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";

type IndicatorCardProps = {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  badgeValue?: string | number;
  badgeVariant?: "default" | "secondary" | "destructive" | "outline";
  onClick?: () => void;
  className?: string;
};

type DashboardClientProps = {
  patients: Patient[]; // Esto ahora es una lista de todas las atenciones
};

const normalizeStr = (val: any): string => {
    return String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function IndicatorCard({
  title,
  value,
  description,
  icon: Icon,
  badgeValue,
  badgeVariant = "default",
  onClick,
  className
}: IndicatorCardProps) {
  const CardComponent = onClick ? "button" : "div";

  return (
    <Card as={CardComponent} onClick={onClick} className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
          <div className="text-2xl font-bold">{value}</div>
          {badgeValue !== undefined && (
            <Badge variant={badgeVariant}>{badgeValue}</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export function DashboardClient({ patients: allAttentions }: DashboardClientProps) {
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'ht' | null;
  }>({ isOpen: false, type: null });

  // Agrupamos atenciones y nos quedamos solo con la más reciente de cada paciente
  const latestAttentions = React.useMemo(() => {
    const patientMap = new Map<string, Patient>();
    allAttentions.forEach(attention => {
      if (!attention.id) return;
      const existing = patientMap.get(attention.id);
      // Asumimos que las fechas están en formato D/M/A y las convertimos para comparar
      const parseDate = (dateStr: string) => {
        const parts = dateStr.split('/');
        if (parts.length === 3) {
            // new Date(year, monthIndex, day)
            return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        }
        return new Date(dateStr);
      }
      
      const newDate = attention.fechaAtencion ? parseDate(attention.fechaAtencion) : new Date(0);
      const existingDate = existing?.fechaAtencion ? parseDate(existing.fechaAtencion) : new Date(0);

      if (!existing || newDate > existingDate) {
        patientMap.set(attention.id, attention);
      }
    });
    return Array.from(patientMap.values());
  }, [allAttentions]);


  const totalPatients = latestAttentions.length;

  const {
    htCompensated,
    htNotCompensated,
    uncompensatedHtPatients,
    htCompensatedPercent,
    dmCompensated,
    dmNotCompensated,
    dmCompensatedPercent,
    ldlCompensated,
    ldlCompensatedPercent,
    podoscopyCoveragePercent,
    totalHT,
    totalDM,
    totalLDL,
    uncompensatedDmPatients,
  } = React.useMemo(() => {
    const htPatients = latestAttentions.filter(p => normalizeStr(p.hipertension) === 'hipertension');
    const dmPatients = latestAttentions.filter(p => normalizeStr(p.diabetes) === 'diabetes');

    const compensatedHtPatients = htPatients.filter((p) => {
        const edad = p.edadAnos ?? 0;
        const sistolica = p.presionSistolica ?? 0;
        const diastolica = p.presionDiastolica ?? 0;

        if (diastolica >= 90) {
          return false;
        }

        if (edad >= 80) {
            return sistolica < 150;
        } else {
            return sistolica < 140;
        }
    });
    const htCompensatedCount = compensatedHtPatients.length;
    const uncompensatedHtPatientsList = htPatients.filter(p => !compensatedHtPatients.some(cp => cp.id === p.id));


    const compensatedDmPatients = dmPatients.filter((p) => {
        const edad = p.edadAnos ?? 0;
        const hba1c = p.resultadoHemoglobinaGlicosilada ?? 100;
        if (edad >= 80) {
            return hba1c < 8;
        }
        return hba1c < 7;
    });
    
    const dmCompensatedCount = compensatedDmPatients.length;
    const uncompensatedDmPatientsList = dmPatients.filter(p => !compensatedDmPatients.some(cp => cp.id === p.id));


    const patientsWithLdl = latestAttentions.filter(p => p.colesterolLDL !== null && p.colesterolLDL !== undefined);
    const ldlCompensatedCount = patientsWithLdl.filter(
      (p) => (p.colesterolLDL ?? 200) < 100
    ).length;
     const podoscopyCoverage = dmPatients.filter(
      p => p.neuropatiaDiabeticaSensitiva !== undefined && p.neuropatiaDiabeticaSensitiva !== null
    ).length;


    return {
      htCompensated: htCompensatedCount,
      htNotCompensated: htPatients.length - htCompensatedCount,
      uncompensatedHtPatients: uncompensatedHtPatientsList,
      htCompensatedPercent:
        htPatients.length > 0
          ? ((htCompensatedCount / htPatients.length) * 100).toFixed(0)
          : "0",
      dmCompensated: dmCompensatedCount,
      dmNotCompensated: dmPatients.length - dmCompensatedCount,
      uncompensatedDmPatients: uncompensatedDmPatientsList,
      dmCompensatedPercent:
        dmPatients.length > 0
          ? ((dmCompensatedCount / dmPatients.length) * 100).toFixed(0)
          : "0",
      ldlCompensated: ldlCompensatedCount,
      ldlCompensatedPercent:
        patientsWithLdl.length > 0
          ? ((ldlCompensatedCount / patientsWithLdl.length) * 100).toFixed(0)
          : "0",
      podoscopyCoveragePercent:
        dmPatients.length > 0
          ? ((podoscopyCoverage / dmPatients.length) * 100).toFixed(0)
          : "0",
      totalHT: htPatients.length,
      totalDM: dmPatients.length,
      totalLDL: patientsWithLdl.length,
    };
  }, [latestAttentions]);
  
  const getNutritionalStatus = (imc?: number | null) => {
    if (!imc) return "Sin Datos";
    if (imc < 18.5) return "Bajo Peso";
    if (imc < 25) return "Normal";
    if (imc < 30) return "Sobrepeso";
    return "Obesidad";
  };

  const nutritionalStatusData = React.useMemo(() => {
    const counts = {
      "Bajo Peso": 0,
      "Normal": 0,
      "Sobrepeso": 0,
      "Obesidad": 0,
      "Sin Datos": 0,
    };

    latestAttentions.forEach(p => {
        const status = getNutritionalStatus(p.imc);
        counts[status]++;
    });

    return [
      { name: "Bajo Peso", value: counts["Bajo Peso"], fill: "hsl(var(--chart-1))" },
      { name: "Normal", value: counts["Normal"], fill: "hsl(var(--chart-2))" },
      { name: "Sobrepeso", value: counts["Sobrepeso"], fill: "hsl(var(--chart-3))" },
      { name: "Obesidad", value: counts["Obesidad"], fill: "hsl(var(--chart-4))" },
    ];
  }, [latestAttentions]);
  
  const chartConfig = {
    value: {
      label: "Pacientes",
    },
    "Bajo Peso": {
      label: "Bajo Peso",
      color: "hsl(var(--chart-1))",
    },
    "Normal": {
        label: "Normal",
        color: "hsl(var(--chart-2))",
    },
    "Sobrepeso": {
        label: "Sobrepeso",
        color: "hsl(var(--chart-3))",
    },
    "Obesidad": {
        label: "Obesidad",
        color: "hsl(var(--chart-4))",
    },
  } satisfies ChartConfig;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Vista general de los indicadores del programa cardiovascular, basada en la última atención de cada paciente."
      />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <IndicatorCard
            title="Total Pacientes Únicos"
            value={totalPatients.toString()}
            description="Pacientes con al menos una atención"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación de P.A."
            value={`${htCompensatedPercent}%`}
            description={`${htCompensated} de ${totalHT} hipertensos compensados`}
            icon={Activity}
            badgeValue="<140/90 (<150/90 >=80a)"
        />
        <IndicatorCard
            title="Compensación de Diabetes"
            value={`${dmCompensatedPercent}%`}
            description={`${dmCompensated} de ${totalDM} diabéticos compensados`}
            icon={Droplet}
            badgeValue="HbA1c <7% (<8% >=80a)"
        />
         <IndicatorCard
            title="Compensación Colesterol LDL"
            value={`${ldlCompensatedPercent}%`}
            description={`${ldlCompensated} de ${totalLDL} con medición`}
            icon={Target}
            badgeValue="LDL < 100"
        />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Distribución del Estado Nutricional (IMC)</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[250px] w-full">
              <RechartsBarChart data={nutritionalStatusData} accessibilityLayer layout="vertical">
                <CartesianGrid horizontal={false} />
                <YAxis dataKey="name" type="category" tickLine={false} tickMargin={10} axisLine={false} reversed hide/>
                <XAxis type="number" dataKey="value" hide/>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="line" />}
                />
                 <Bar dataKey="value" layout="vertical" radius={5}>
                    {nutritionalStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                 </Bar>
              </RechartsBarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <IndicatorCard
              title="Diabetes No Compensada"
              value={dmNotCompensated.toString()}
              description={`de ${totalDM} pacientes diabéticos`}
              icon={ShieldAlert}
              badgeValue="Fuera de Meta"
              badgeVariant="destructive"
              onClick={() => setModalState({ isOpen: true, type: 'dm'})}
              className="cursor-pointer hover:bg-muted"
            />
            <IndicatorCard
              title="P.A. No Compensada"
              value={htNotCompensated.toString()}
              description={`de ${totalHT} pacientes hipertensos`}
              icon={ShieldAlert}
              badgeValue="Fuera de Meta"
              badgeVariant="destructive"
              onClick={() => setModalState({ isOpen: true, type: 'ht'})}
              className="cursor-pointer hover:bg-muted"
            />
             <IndicatorCard
                title="Total Diabéticos"
                value={totalDM.toString()}
                description="Pacientes con diagnóstico de Diabetes"
                icon={Biohazard}
            />
            <IndicatorCard
                title="Total Hipertensos"
                value={totalHT.toString()}
                description="Pacientes con diagnóstico de Hipertensión"
                icon={HeartPulse}
            />
        </div>
      </div>
      <UncompensatedPatientsModal
        isOpen={modalState.isOpen}
        onOpenChange={(isOpen) => setModalState({ isOpen, type: null })}
        patients={modalState.type === 'dm' ? uncompensatedDmPatients : uncompensatedHtPatients}
        type={modalState.type ?? 'dm'}
      />
    </>
  );
}
