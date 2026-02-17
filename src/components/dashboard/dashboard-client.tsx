"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import { usePatientsContext } from "@/contexts/patients-context";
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
  ShieldCheck,
  ShieldAlert,
  BarChart3,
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
  Cell,
} from "recharts";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";
import { useClinicalRules } from "@/contexts/clinical-rules-context";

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
  patients: Patient[];
};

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
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export function DashboardClient({ patients }: DashboardClientProps) {
  const { rules } = useClinicalRules();
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'hta' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });

  const dashboardStats = React.useMemo(() => {
    const totalPatients = patients.length;

    const htPatients = patients.filter(p => p.comorbidities?.includes('Hipertensión'));
    const dmPatients = patients.filter(p => p.comorbidities?.includes('Diabetes'));
    
    const htCompensated = htPatients.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmCompensated = dmPatients.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htNotCompensatedPatients = htPatients.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotCompensatedPatients = dmPatients.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htCompensatedPercent = htPatients.length > 0 ? ((htCompensated / htPatients.length) * 100).toFixed(0) : "0";
    const dmCompensatedPercent = dmPatients.length > 0 ? ((dmCompensated / dmPatients.length) * 100).toFixed(0) : "0";

    const nutritionalStatusData = { "Bajo Peso": 0, "Normal": 0, "Sobrepeso": 0, "Obesidad": 0 };
    // This part would need the last IMC, which should be in the patient summary doc.
    // For now, we'll leave it as a placeholder.
    // patients.forEach(p => { ... });

    return {
      totalPatients,
      totalHT: htPatients.length,
      totalDM: dmPatients.length,
      htCompensated,
      dmCompensated,
      htNotCompensated: htPatients.length - htCompensated,
      dmNotCompensated: dmPatients.length - dmCompensated,
      htCompensatedPercent,
      dmCompensatedPercent,
      htNotCompensatedPatients,
      dmNotCompensatedPatients,
      nutritionalStatusData,
    };
  }, [patients]);
  
  const chartData = [
      { name: "Bajo Peso", value: dashboardStats.nutritionalStatusData["Bajo Peso"], fill: "hsl(var(--chart-1))" },
      { name: "Normal", value: dashboardStats.nutritionalStatusData["Normal"], fill: "hsl(var(--chart-2))" },
      { name: "Sobrepeso", value: dashboardStats.nutritionalStatusData["Sobrepeso"], fill: "hsl(var(--chart-3))" },
      { name: "Obesidad", value: dashboardStats.nutritionalStatusData["Obesidad"], fill: "hsl(var(--chart-4))" },
  ];
  
  const chartConfig = {
    value: { label: "Pacientes" },
    "Bajo Peso": { label: "Bajo Peso", color: "hsl(var(--chart-1))" },
    "Normal": { label: "Normal", color: "hsl(var(--chart-2))" },
    "Sobrepeso": { label: "Sobrepeso", color: "hsl(var(--chart-3))" },
    "Obesidad": { label: "Obesidad", color: "hsl(var(--chart-4))" },
  } satisfies ChartConfig;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Vista general de los indicadores del programa cardiovascular."
      />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <IndicatorCard
            title="Total Pacientes Únicos"
            value={dashboardStats.totalPatients.toString()}
            description="Pacientes activos en el programa"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación de P.A."
            value={`${dashboardStats.htCompensatedPercent}%`}
            description={`${dashboardStats.htCompensated} de ${dashboardStats.totalHT} hipertensos`}
            icon={ShieldCheck}
        />
        <IndicatorCard
            title="Compensación de Diabetes"
            value={`${dashboardStats.dmCompensatedPercent}%`}
            description={`${dashboardStats.dmCompensated} de ${dashboardStats.totalDM} diabéticos`}
            icon={ShieldCheck}
        />
        <IndicatorCard
            title="Riesgo Cardiovascular Alto"
            value={patients.filter(p => p.riskLevel === 'Alto' || p.riskLevel === 'Muy Alto').length.toString()}
            description="Pacientes con RCV alto o muy alto"
            icon={Activity}
        />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Distribución del Estado Nutricional (Último IMC)</CardTitle>
          </CardHeader>
          <CardContent>
             <ChartContainer config={chartConfig} className="h-[250px] w-full">
               <RechartsBarChart data={chartData} accessibilityLayer layout="vertical" margin={{left: 20}}>
                 <CartesianGrid horizontal={false} />
                 <YAxis dataKey="name" type="category" tickLine={false} tickMargin={10} axisLine={false} reversed/>
                 <XAxis type="number" dataKey="value" hide/>
                 <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                  <Bar dataKey="value" layout="vertical" radius={5}>
                     {chartData.map((entry) => (
                       <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                     ))}
                  </Bar>
               </RechartsBarChart>
             </ChartContainer>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <IndicatorCard
              title="Diabetes No Compensada"
              value={dashboardStats.dmNotCompensated.toString()}
              description={`de ${dashboardStats.totalDM} pacientes diabéticos`}
              icon={ShieldAlert}
              badgeVariant="destructive"
              onClick={() => setModalState({ isOpen: true, type: 'dm', patients: dashboardStats.dmNotCompensatedPatients })}
              className="cursor-pointer hover:bg-muted"
            />
            <IndicatorCard
              title="P.A. No Compensada"
              value={dashboardStats.htNotCompensated.toString()}
              description={`de ${dashboardStats.totalHT} pacientes hipertensos`}
              icon={ShieldAlert}
              badgeVariant="destructive"
              onClick={() => setModalState({ isOpen: true, type: 'hta', patients: dashboardStats.htNotCompensatedPatients })}
              className="cursor-pointer hover:bg-muted"
            />
             <IndicatorCard
                title="Total Diabéticos"
                value={dashboardStats.totalDM.toString()}
                description="Pacientes con diagnóstico de Diabetes"
                icon={Biohazard}
            />
            <IndicatorCard
                title="Total Hipertensos"
                value={dashboardStats.totalHT.toString()}
                description="Pacientes con diagnóstico de Hipertensión"
                icon={HeartPulse}
            />
        </div>
      </div>
       <UncompensatedPatientsModal
        isOpen={modalState.isOpen}
        onOpenChange={(isOpen) => setModalState({ ...modalState, isOpen })}
        patients={modalState.patients}
        type={modalState.type}
      />
    </>
  );
}
