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
  ArrowUpRight,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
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
    };
  }, [patients]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Panel de Control Clínico"
        description="Indicadores clave de salud para el Programa de Salud Cardiovascular."
      />

      {/* Fila 1: Indicadores Generales */}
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

      {/* Fila 2: Alertas de Compensación */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-1">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <h2 className="text-lg font-bold tracking-tight">Atención Prioritaria</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
            <IndicatorCard
              title="Diabetes No Compensada"
              value={stats.dmNotComp.length.toString()}
              description="Pacientes que no cumplen meta de HbA1c"
              icon={ShieldAlert}
              variant="error"
              onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
              className="py-6"
            />
            <IndicatorCard
              title="P.A. No Compensada"
              value={stats.htaNotComp.length.toString()}
              description="Pacientes que no cumplen meta de Presión Arterial"
              icon={ShieldAlert}
              variant="warning"
              onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
              className="py-6"
            />
        </div>
      </div>

      {/* Fila 3: Distribución Demográfica */}
      <Card className="shadow-sm border-border/50 bg-muted/20">
          <CardHeader className="pb-4">
              <CardTitle className="text-base font-bold uppercase tracking-wider text-muted-foreground">Distribución por Diagnóstico Principal</CardTitle>
              <CardDescription>Resumen de condiciones prevalentes en la población activa</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-8 md:grid-cols-2">
              <div className="flex items-center justify-between p-4 bg-background rounded-lg border shadow-sm">
                  <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-red-100">
                          <HeartPulse className="h-5 w-5 text-red-600" />
                      </div>
                      <span className="font-semibold">Hipertensión Arterial</span>
                  </div>
                  <div className="text-2xl font-bold">{stats.totalHTA}</div>
              </div>
              <div className="flex items-center justify-between p-4 bg-background rounded-lg border shadow-sm">
                  <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-amber-100">
                          <Biohazard className="h-5 w-5 text-amber-600" />
                      </div>
                      <span className="font-semibold">Diabetes Mellitus</span>
                  </div>
                  <div className="text-2xl font-bold">{stats.totalDM}</div>
              </div>
          </CardContent>
      </Card>

      <UncompensatedPatientsModal
        isOpen={modalState.isOpen}
        onOpenChange={(isOpen) => setModalState({ ...modalState, isOpen })}
        patients={modalState.patients}
        type={modalState.type}
      />
    </div>
  );
}