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
  BarChart,
  Activity,
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";
import { BarChart as RechartsBarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";

type DashboardClientProps = {
  patients: Patient[];
};

export function DashboardClient({ patients }: DashboardClientProps) {
  const totalPatients = patients.length;
  const avgAge = React.useMemo(() => {
    if (totalPatients === 0) return 0;
    const patientsWithAge = patients.filter(p => typeof p.edadAnos === 'number');
    if (patientsWithAge.length === 0) return 0;
    const totalAge = patientsWithAge.reduce((sum, p) => sum + p.edadAnos!, 0);
    return (totalAge / patientsWithAge.length).toFixed(1);
  }, [patients, totalPatients]);

  const highRiskPatients = React.useMemo(
    () => patients.filter((p) => p.riesgoCardiovascular === "Alto").length,
    [patients]
  );
  
  const avgBmi = React.useMemo(() => {
    if (totalPatients === 0) return 0;
    const patientsWithBmi = patients.filter(p => typeof p.imc === 'number');
    if (patientsWithBmi.length === 0) return 0;
    const totalBmi = patientsWithBmi.reduce((sum, p) => sum + p.imc!, 0);
    return (totalBmi / patientsWithBmi.length).toFixed(1);
  }, [patients, totalPatients]);


  const conditionsData = React.useMemo(() => {
    const counts = {
      diabetes: patients.filter(p => p.diabetes).length,
      hipertension: patients.filter(p => p.hipertension).length,
      tabaquismo: patients.filter(p => p.tabaquismo).length,
      obesidad: patients.filter(p => p.obesidad).length,
      dislipidemia: patients.filter(p => p.dislipidemia).length,
    };
    return [
      { name: "Diabetes", value: counts.diabetes, fill: "hsl(var(--chart-1))" },
      { name: "Hipertensión", value: counts.hipertension, fill: "hsl(var(--chart-2))" },
      { name: "Tabaquismo", value: counts.tabaquismo, fill: "hsl(var(--chart-3))" },
      { name: "Obesidad", value: counts.obesidad, fill: "hsl(var(--chart-4))" },
      { name: "Dislipidemia", value: counts.dislipidemia, fill: "hsl(var(--chart-5))" },
    ];
  }, [patients]);
  
  const chartConfig = {
    value: {
      label: "Pacientes",
    },
    diabetes: {
      label: "Diabetes",
      color: "hsl(var(--chart-1))",
    },
    hipertension: {
        label: "Hipertensión",
        color: "hsl(var(--chart-2))",
    },
    tabaquismo: {
        label: "Tabaquismo",
        color: "hsl(var(--chart-3))",
    },
     obesidad: {
        label: "Obesidad",
        color: "hsl(var(--chart-4))",
    },
    dislipidemia: {
        label: "Dislipidemia",
        color: "hsl(var(--chart-5))",
    },
  } satisfies ChartConfig;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Vista general del estado de los pacientes."
      />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Pacientes
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPatients}</div>
            <p className="text-xs text-muted-foreground">
              Pacientes registrados en el sistema
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pacientes de Alto Riesgo
            </CardTitle>
            <HeartPulse className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{highRiskPatients}</div>
             <p className="text-xs text-muted-foreground">
              Riesgo cardiovascular alto
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Edad Promedio</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgAge} años</div>
            <p className="text-xs text-muted-foreground">
              Promedio de edad de los pacientes
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">IMC Promedio</CardTitle>
            <BarChart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgBmi}</div>
            <p className="text-xs text-muted-foreground">
              Índice de Masa Corporal promedio
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6">
        <Card>
            <CardHeader>
                <CardTitle>Distribución de Condiciones</CardTitle>
            </CardHeader>
            <CardContent>
                <ChartContainer config={chartConfig} className="h-[300px] w-full">
                    <RechartsBarChart data={conditionsData} accessibilityLayer>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="name" tickLine={false} tickMargin={10} axisLine={false} />
                        <YAxis />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="value" radius={8} />
                    </RechartsBarChart>
                </ChartContainer>
            </CardContent>
        </Card>
      </div>
    </>
  );
}
