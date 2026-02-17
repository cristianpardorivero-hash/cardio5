"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Users,
  Activity,
  ShieldCheck,
  ShieldAlert,
  Biohazard,
  HeartPulse,
  Scale,
  ArrowUpRight,
  TrendingUp,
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
  Cell,
  LabelList,
} from "recharts";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";
import { cn } from "@/lib/utils";

type IndicatorCardProps = {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  variant?: "default" | "warning" | "error" | "success";
  onClick?: () => void;
  className?: string;
};

function IndicatorCard({
  title,
  value,
  description,
  icon: Icon,
  variant = "default",
  onClick,
  className
}: IndicatorCardProps) {
  const CardComponent = onClick ? "button" : "div";

  const variants = {
      default: "border-border",
      warning: "border-amber-200 bg-amber-50/30",
      error: "border-red-200 bg-red-50/30",
      success: "border-emerald-200 bg-emerald-50/30",
  };

  const iconColors = {
      default: "text-primary",
      warning: "text-amber-600",
      error: "text-red-600",
      success: "text-emerald-600",
  };

  return (
    <Card 
      as={CardComponent} 
      onClick={onClick} 
      className={cn(
        "relative overflow-hidden transition-all duration-200", 
        onClick && "hover:shadow-md hover:-translate-y-1 cursor-pointer text-left w-full",
        variants[variant],
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</CardTitle>
        <div className={cn("p-2 rounded-full bg-background shadow-sm", iconColors[variant])}>
            <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
            <div className="text-3xl font-bold tracking-tight">{value}</div>
            {onClick && <ArrowUpRight className="h-3 w-3 text-muted-foreground opacity-50" />}
        </div>
        <p className="text-xs text-muted-foreground mt-1 font-medium">{description}</p>
      </CardContent>
    </Card>
  );
}

type DashboardClientProps = {
  patients: Patient[];
};

export function DashboardClient({ patients }: DashboardClientProps) {
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'hta' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });

  const stats = React.useMemo(() => {
    const total = patients.length;
    const hta = patients.filter(p => p.comorbidities?.includes('Hipertensión'));
    const dm = patients.filter(p => p.comorbidities?.includes('Diabetes'));
    
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htaNotComp = hta.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dm.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = hta.length > 0 ? ((htaComp / hta.length) * 100).toFixed(0) : "0";
    const dmPercent = dm.length > 0 ? ((dmComp / dm.length) * 100).toFixed(0) : "0";

    const highRisk = patients.filter(p => p.riskLevel === 'Alto' || p.riskLevel === 'Muy Alto').length;

    const nutStatus = { "Bajo Peso": 0, "Normal": 0, "Sobrepeso": 0, "Obesidad": 0 };
    patients.forEach(p => {
        if (p.lastImcStatus && nutStatus.hasOwnProperty(p.lastImcStatus)) {
            nutStatus[p.lastImcStatus as keyof typeof nutStatus]++;
        }
    });

    return {
      total,
      totalHTA: hta.length,
      totalDM: dm.length,
      htaComp,
      dmComp,
      htaNotComp,
      dmNotComp,
      htaPercent,
      dmPercent,
      highRisk,
      nutStatus,
    };
  }, [patients]);
  
  const chartData = [
      { name: "Bajo Peso", value: stats.nutStatus["Bajo Peso"], fill: "hsl(var(--chart-1))" },
      { name: "Normal", value: stats.nutStatus["Normal"], fill: "hsl(var(--chart-2))" },
      { name: "Sobrepeso", value: stats.nutStatus["Sobrepeso"], fill: "hsl(var(--chart-3))" },
      { name: "Obesidad", value: stats.nutStatus["Obesidad"], fill: "hsl(var(--chart-4))" },
  ];
  
  const chartConfig = {
    value: { label: "Pacientes" },
    "Bajo Peso": { label: "Bajo Peso", color: "hsl(var(--chart-1))" },
    "Normal": { label: "Normal", color: "hsl(var(--chart-2))" },
    "Sobrepeso": { label: "Sobrepeso", color: "hsl(var(--chart-3))" },
    "Obesidad": { label: "Obesidad", color: "hsl(var(--chart-4))" },
  } satisfies ChartConfig;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Panel de Control Clínico"
        description="Indicadores clave de salud para el Programa de Salud Cardiovascular."
      />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <IndicatorCard
            title="Población Activa"
            value={stats.total.toString()}
            description="Pacientes bajo control"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación P.A."
            value={`${stats.htaPercent}%`}
            description={`${stats.htaComp} de ${stats.totalHTA} pacientes`}
            icon={ShieldCheck}
            variant="success"
        />
        <IndicatorCard
            title="Compensación HbA1c"
            value={`${stats.dmPercent}%`}
            description={`${stats.dmComp} de ${stats.totalDM} pacientes`}
            icon={TrendingUp}
            variant="success"
        />
        <IndicatorCard
            title="Riesgo CV Crítico"
            value={stats.highRisk.toString()}
            description="Riesgo Alto o Muy Alto"
            icon={Activity}
            variant={stats.highRisk > 0 ? "error" : "default"}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 shadow-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle className="text-lg">Estado Nutricional</CardTitle>
                <CardDescription>Distribución basada en el último IMC registrado</CardDescription>
            </div>
            <Scale className="h-5 w-5 text-muted-foreground opacity-30" />
          </CardHeader>
          <CardContent>
             <ChartContainer config={chartConfig} className="h-[300px] w-full">
               <RechartsBarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30 }}>
                 <CartesianGrid horizontal={false} strokeDasharray="3 3" opacity={0.3} />
                 <YAxis dataKey="name" type="category" tickLine={false} tickMargin={10} axisLine={false} width={100}/>
                 <XAxis type="number" hide/>
                 <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Bar dataKey="value" layout="vertical" radius={6} barSize={40}>
                     {chartData.map((entry) => (
                       <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                     ))}
                     <LabelList dataKey="value" position="right" className="fill-foreground font-bold" fontSize={12} offset={10}/>
                  </Bar>
               </RechartsBarChart>
             </ChartContainer>
          </CardContent>
        </Card>

        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4">
                <IndicatorCard
                  title="Diabetes No Compensada"
                  value={stats.dmNotComp.length.toString()}
                  description="Requiere revisión inmediata"
                  icon={ShieldAlert}
                  variant="error"
                  onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
                />
                <IndicatorCard
                  title="P.A. No Compensada"
                  value={stats.htaNotComp.length.toString()}
                  description="Falla en meta sistólica/diastólica"
                  icon={ShieldAlert}
                  variant="warning"
                  onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
                />
            </div>
            
            <Card className="shadow-sm border-border/50 bg-muted/20">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Distribución por Diagnóstico</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <HeartPulse className="h-4 w-4 text-red-500" />
                            <span className="text-sm font-medium">Hipertensión</span>
                        </div>
                        <span className="text-sm font-bold">{stats.totalHTA}</span>
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Biohazard className="h-4 w-4 text-amber-500" />
                            <span className="text-sm font-medium">Diabetes</span>
                        </div>
                        <span className="text-sm font-bold">{stats.totalDM}</span>
                    </div>
                </CardContent>
            </Card>
        </div>
      </div>

      <UncompensatedPatientsModal
        isOpen={modalState.isOpen}
        onOpenChange={(isOpen) => setModalState({ ...modalState, isOpen })}
        patients={modalState.patients}
        type={modalState.type}
      />
    </div>
  );
}
