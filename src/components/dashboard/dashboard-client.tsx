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
  ShieldQuestion,
} from "lucide-react";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";
import { cn } from "@/lib/utils";

type IndicatorCardProps = {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  variant?: "default" | "warning" | "error" | "success" | "info";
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
      default: "border-border shadow-sm",
      warning: "border-amber-200 bg-amber-50/30",
      error: "border-red-200 bg-red-50/30",
      success: "border-emerald-200 bg-emerald-50/30",
      info: "border-sky-200 bg-sky-50/30",
  };

  const iconColors = {
      default: "text-primary",
      warning: "text-amber-600",
      error: "text-red-600",
      success: "text-emerald-600",
      info: "text-sky-600",
  };

  return (
    <Card 
      as={CardComponent} 
      onClick={onClick} 
      className={cn(
        "relative overflow-hidden transition-all duration-300", 
        onClick && "hover:shadow-lg hover:-translate-y-1 cursor-pointer text-left w-full border-2",
        variants[variant],
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground/80">{title}</CardTitle>
        <div className={cn("p-2 rounded-xl bg-background shadow-sm border", iconColors[variant])}>
            <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black tracking-tight">{value}</div>
            {onClick && <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-30" />}
        </div>
        <p className="text-xs text-muted-foreground mt-2 font-semibold flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-40" />
          {description}
        </p>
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
    const activePatients = patients.filter(p => p.status !== 'Inactivo');
    
    const total = activePatients.length;
    const hta = activePatients.filter(p => p.comorbidities?.includes('Hipertensión'));
    const dm = activePatients.filter(p => p.comorbidities?.includes('Diabetes'));
    
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htaNotComp = hta.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dm.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = hta.length > 0 ? ((htaComp / hta.length) * 100).toFixed(0) : "0";
    const dmPercent = dm.length > 0 ? ((dmComp / dm.length) * 100).toFixed(0) : "0";

    const highRisk = activePatients.filter(p => p.riskLevel === 'Alto').length;
    const moderateRisk = activePatients.filter(p => p.riskLevel === 'Moderado').length;
    const lowRisk = activePatients.filter(p => p.riskLevel === 'Bajo').length;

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
      moderateRisk,
      lowRisk,
    };
  }, [patients]);

  return (
    <div className="space-y-10 pb-10">
      <PageHeader
        title="Panel de Control Clínico"
        description="Indicadores de salud vigentes (últimos 12 meses) de la población activa."
      />

      {/* Fila 1: Indicadores de Población y Compensación */}
      <div className="grid gap-6 md:grid-cols-3">
        <IndicatorCard
            title="Población Activa"
            value={stats.total.toString()}
            description="Pacientes bajo control vigente"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación P.A. (12m)"
            value={`${stats.htaPercent}%`}
            description={`${stats.htaComp} de ${stats.totalHTA} compensados`}
            icon={ShieldCheck}
            variant="success"
        />
        <IndicatorCard
            title="Compensación HbA1c (12m)"
            value={`${stats.dmPercent}%`}
            description={`${stats.dmComp} de ${stats.totalDM} compensados`}
            icon={TrendingUp}
            variant="success"
        />
      </div>

      {/* Fila 2: Distribución de Riesgo Cardiovascular */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b pb-2">
            <Activity className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-black uppercase tracking-widest opacity-70">Distribución de Riesgo CV</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
            <IndicatorCard
                title="Riesgo Alto"
                value={stats.highRisk.toString()}
                description="Prioridad de atención inmediata"
                icon={ShieldAlert}
                variant={stats.highRisk > 0 ? "error" : "default"}
            />
            <IndicatorCard
                title="Riesgo Moderado"
                value={stats.moderateRisk.toString()}
                description="Control cada 6 meses"
                icon={ShieldCheck}
                variant="warning"
            />
            <IndicatorCard
                title="Riesgo Bajo"
                value={stats.lowRisk.toString()}
                description="Control anual programado"
                icon={ShieldCheck}
                variant="info"
            />
        </div>
      </div>

      {/* Fila 3: Alertas de Compensación */}
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b pb-2">
            <div className="flex items-center gap-2">
                <AlertCircle className="h-6 w-6 text-destructive animate-pulse" />
                <h2 className="text-xl font-black tracking-tight">Atención Prioritaria</h2>
            </div>
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Requieren Intervención</span>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
            <IndicatorCard
              title="Diabetes No Compensada"
              value={stats.dmNotComp.length.toString()}
              description="Fuera de meta HbA1c (12m)"
              icon={ShieldAlert}
              variant="error"
              onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
              className="py-8"
            />
            <IndicatorCard
              title="P.A. No Compensada"
              value={stats.htaNotComp.length.toString()}
              description="Fuera de meta P.A. (12m)"
              icon={ShieldAlert}
              variant="warning"
              onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
              className="py-8"
            />
        </div>
      </div>

      {/* Fila 4: Distribución Demográfica */}
      <Card className="shadow-lg border-2 border-muted/50 bg-muted/5 overflow-hidden rounded-2xl">
          <CardHeader className="bg-muted/10 border-b pb-6">
              <div className="flex justify-between items-center">
                <div>
                    <CardTitle className="text-lg font-black uppercase tracking-widest text-foreground">Distribución por Diagnóstico</CardTitle>
                    <CardDescription className="font-medium">Resumen de condiciones prevalentes en activos</CardDescription>
                </div>
                <div className="bg-background px-4 py-2 rounded-full border text-xs font-bold shadow-sm">
                    {stats.total} Pacientes Totales
                </div>
              </div>
          </CardHeader>
          <CardContent className="grid gap-8 md:grid-cols-2 p-8">
              <div className="flex items-center justify-between p-6 bg-background rounded-2xl border-2 shadow-sm transition-transform hover:scale-[1.02]">
                  <div className="flex items-center gap-4">
                      <div className="p-3 rounded-xl bg-red-100/50">
                          <HeartPulse className="h-6 w-6 text-red-600" />
                      </div>
                      <div>
                        <span className="font-black text-sm uppercase tracking-wider block">Hipertensión</span>
                        <span className="text-xs text-muted-foreground font-bold">Arterial Crónica</span>
                      </div>
                  </div>
                  <div className="text-4xl font-black text-red-600">{stats.totalHTA}</div>
              </div>
              <div className="flex items-center justify-between p-6 bg-background rounded-2xl border-2 shadow-sm transition-transform hover:scale-[1.02]">
                  <div className="flex items-center gap-4">
                      <div className="p-3 rounded-xl bg-amber-100/50">
                          <Biohazard className="h-6 w-6 text-amber-600" />
                      </div>
                      <div>
                        <span className="font-black text-sm uppercase tracking-wider block">Diabetes</span>
                        <span className="text-xs text-muted-foreground font-bold">Mellitus Tipo 2</span>
                      </div>
                  </div>
                  <div className="text-4xl font-black text-amber-600">{stats.totalDM}</div>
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
