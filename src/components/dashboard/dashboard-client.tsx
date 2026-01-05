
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
} from "recharts";
import { Badge } from "../ui/badge";

type DashboardClientProps = {
  patients: Patient[];
};

function IndicatorCard({
  title,
  value,
  description,
  icon: Icon,
  badgeValue,
  badgeVariant = "default",
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  badgeValue?: string | number;
  badgeVariant?: "default" | "secondary" | "destructive";
}) {
  return (
    <Card>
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

export function DashboardClient({ patients }: DashboardClientProps) {
  const totalPatients = patients.length;

  const {
    htCompensated,
    htCompensatedPercent,
    dmCompensated,
    dmCompensatedPercent,
    ldlCompensated,
    ldlCompensatedPercent,
    podoscopyCoveragePercent,
    totalHT,
    totalDM,
    totalLDL,
  } = React.useMemo(() => {
    const htPatients = patients.filter((p) => p.hipertension === true);
    const dmPatients = patients.filter((p) => p.diabetes === true);

    const htCompensatedCount = htPatients.filter((p) => {
        const edad = p.edadAnos ?? 0;
        const sistolica = p.presionSistolica ?? 0;
        const diastolica = p.presionDiastolica ?? 0;

        if (edad > 79) {
            return sistolica < 150 && diastolica < 90;
        }
        return sistolica < 140 && diastolica < 90;
    }).length;

    const dmCompensatedCount = dmPatients.filter((p) => {
        const edad = p.edadAnos ?? 0;
        const hba1c = p.resultadoHemoglobinaGlicosilada ?? 100;
        if (edad > 79) {
            return hba1c < 8;
        }
        return hba1c < 7;
    }).length;

    const ldlCompensatedCount = patients.filter(
      (p) => (p.colesterolLDL ?? 200) < 100
    ).length;
     const podoscopyCoverage = dmPatients.filter(
      p => p.neuropatiaDiabeticaSensitiva !== undefined && p.neuropatiaDiabeticaSensitiva !== null
    ).length;


    return {
      htCompensated: htCompensatedCount,
      htCompensatedPercent:
        htPatients.length > 0
          ? ((htCompensatedCount / htPatients.length) * 100).toFixed(0)
          : "0",
      dmCompensated: dmCompensatedCount,
      dmCompensatedPercent:
        dmPatients.length > 0
          ? ((dmCompensatedCount / dmPatients.length) * 100).toFixed(0)
          : "0",
      ldlCompensated: ldlCompensatedCount,
      ldlCompensatedPercent:
        patients.length > 0
          ? ((ldlCompensatedCount / patients.length) * 100).toFixed(0)
          : "0",
      podoscopyCoveragePercent:
        dmPatients.length > 0
          ? ((podoscopyCoverage / dmPatients.length) * 100).toFixed(0)
          : "0",
      totalHT: htPatients.length,
      totalDM: dmPatients.length,
      totalLDL: patients.length,
    };
  }, [patients]);
  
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

    patients.forEach(p => {
        const status = getNutritionalStatus(p.imc);
        counts[status]++;
    });

    return [
      { name: "Bajo Peso", value: counts["Bajo Peso"], fill: "hsl(var(--chart-1))" },
      { name: "Normal", value: counts["Normal"], fill: "hsl(var(--chart-2))" },
      { name: "Sobrepeso", value: counts["Sobrepeso"], fill: "hsl(var(--chart-3))" },
      { name: "Obesidad", value: counts["Obesidad"], fill: "hsl(var(--chart-4))" },
    ];
  }, [patients]);
  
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
        description="Vista general de los indicadores del programa cardiovascular."
      />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <IndicatorCard
            title="Total Pacientes"
            value={totalPatients.toString()}
            description="Pacientes registrados en el sistema"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación de P.A."
            value={`${htCompensatedPercent}%`}
            description={`${htCompensated} de ${totalHT} pacientes hipertensos`}
            icon={HeartPulse}
            badgeValue="<140/90 (<150/90 >79a)"
        />
        <IndicatorCard
            title="Compensación de Diabetes"
            value={`${dmCompensatedPercent}%`}
            description={`${dmCompensated} de ${totalDM} pacientes diabéticos`}
            icon={Droplet}
            badgeValue="HbA1c <7% (<8% >79a)"
        />
         <IndicatorCard
            title="Compensación Colesterol LDL"
            value={`${ldlCompensatedPercent}%`}
            description={`${ldlCompensated} de ${totalLDL} pacientes en total`}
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
                    {nutritionalStatusData.map((entry) => (
                      <RechartsBarChart key={entry.name} fill={entry.fill} />
                    ))}
                 </Bar>
              </RechartsBarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                icon={Activity}
            />
            <IndicatorCard
                title="Cobertura de Podoscopía"
                value={`${podoscopyCoveragePercent}%`}
                description={`de ${totalDM} pacientes diabéticos`}
                icon={Footprints}
            />
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pacientes de Alto Riesgo</CardTitle>
                <HeartPulse className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{patients.filter((p) => p.riesgoCardiovascular === "Alto").length}</div>
                 <p className="text-xs text-muted-foreground">
                  Riesgo cardiovascular alto
                </p>
              </CardContent>
            </Card>
        </div>
      </div>
    </>
  );
}
