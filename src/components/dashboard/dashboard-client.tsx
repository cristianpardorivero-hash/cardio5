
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
  TrendingUp,
  AlertCircle,
  Eye,
  Zap,
  FlaskConical,
  Target,
  ArrowUpRight,
} from "lucide-react";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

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

type GoalProgressProps = {
  label: string;
  current: number;
  total: number;
  targetPercent: number;
  unit?: string;
};

function GoalProgress({ label, current, total, targetPercent, unit = "%" }: GoalProgressProps) {
  const currentPercent = total > 0 ? (current / total) * 100 : 0;
  const isMeetingGoal = currentPercent >= targetPercent;

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-end">
        <div className="space-y-0.5">
          <p className="text-sm font-bold">{label}</p>
          <p className="text-[10px] text-muted-foreground uppercase font-black tracking-tighter">
            Actual: {currentPercent.toFixed(1)}{unit} | Meta: {targetPercent}{unit}
          </p>
        </div>
        <div className={cn(
          "text-xs font-black px-2 py-0.5 rounded-full border",
          isMeetingGoal ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
        )}>
          {current}/{total}
        </div>
      </div>
      <Progress value={currentPercent} className="h-2" />
    </div>
  );
}

type DashboardClientProps = {
  patients: Patient[];
};

export function DashboardClient({ patients }: DashboardClientProps) {
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });

  const stats = React.useMemo(() => {
    const activePatients = patients.filter(p => p.status !== 'Inactivo');
    
    const total = activePatients.length;
    
    // Búsqueda por diagnóstico clínico específico "Hipertensión" o "Diabetes"
    // Se utiliza normalización para asegurar que coincida independientemente de acentos
    const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    const hta = activePatients.filter(p => 
      p.comorbidities?.some(c => normalize(c).includes('hipertension'))
    );
    const dm = activePatients.filter(p => 
      p.comorbidities?.some(c => normalize(c).includes('diabet'))
    );
    
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htaNotComp = hta.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dm.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = hta.length > 0 ? (htaComp / hta.length) * 100 : 0;
    const dmPercent = dm.length > 0 ? (dmComp / dm.length) * 100 : 0;

    const highRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'alto').length;
    const moderateRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'moderado').length;
    const lowRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'bajo').length;

    // Vigencias
    const ecgVigentes = activePatients.filter(p => p.vigencias?.ecg?.status === 'Vigente').length;
    const foVigentes = activePatients.filter(p => p.vigencias?.fondoOjo?.status === 'Vigente').length;

    const ecgVencidos = activePatients.filter(p => p.vigencias?.ecg?.status === 'Atrasado');
    const fondoOjoVencidos = activePatients.filter(p => p.vigencias?.fondoOjo?.status === 'Atrasado');
    const racVencidos = activePatients.filter(p => p.vigencias?.rac?.status === 'Atrasado');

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
      ecgVencidos,
      fondoOjoVencidos,
      racVencidos,
      ecgVigentes,
      foVigentes
    };
  }, [patients]);

  return (
    <div className="space-y-10 pb-10">
      <PageHeader
        title="Panel de Control Clínico"
        description="Indicadores de salud vigentes (últimos 12 meses) de la población activa."
      />

      <div className="grid gap-6 md:grid-cols-3">
        <IndicatorCard
            title="Población Activa"
            value={stats.total.toString()}
            description="Pacientes bajo control vigente"
            icon={Users}
        />
        <IndicatorCard
            title="Compensación P.A. (12m)"
            value={`${stats.htaPercent.toFixed(1)}%`}
            description={`${stats.htaComp} de ${stats.totalHTA} compensados`}
            icon={ShieldCheck}
            variant="success"
            onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
        />
        <IndicatorCard
            title="Compensación HbA1c (12m)"
            value={`${stats.dmPercent.toFixed(1)}%`}
            description={`${stats.dmComp} de ${stats.totalDM} compensados`}
            icon={TrendingUp}
            variant="success"
            onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b pb-2">
                <Zap className="h-5 w-5 text-muted-foreground" />
                <h2 className="text-lg font-black uppercase tracking-widest opacity-70">Vigencia de Exámenes Críticos</h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
                <IndicatorCard
                    title="ECG Vencidos"
                    value={stats.ecgVencidos.length.toString()}
                    description="Electrocardiogramas fuera de plazo"
                    icon={Activity}
                    variant={stats.ecgVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'ecg', patients: stats.ecgVencidos })}
                />
                <IndicatorCard
                    title="Fondo Ojo Vencido"
                    value={stats.fondoOjoVencidos.length.toString()}
                    description="Vigilancia de Retinopatía"
                    icon={Eye}
                    variant={stats.fondoOjoVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'fondoOjo', patients: stats.fondoOjoVencidos })}
                />
                <IndicatorCard
                    title="RAC Vencido"
                    value={stats.racVencidos.length.toString()}
                    description="Detección de Daño Renal"
                    icon={FlaskConical}
                    variant={stats.racVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'rac', patients: stats.racVencidos })}
                />
            </div>
          </div>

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
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="h-full border-2 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Metas Institucionales
              </CardTitle>
              <CardDescription>
                Avance frente a compromisos de gestión (Metas Mensuales).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <GoalProgress 
                label="Compensación HTA" 
                current={stats.htaComp} 
                total={stats.totalHTA} 
                targetPercent={70} 
              />
              <GoalProgress 
                label="Compensación DM2" 
                current={stats.dmComp} 
                total={stats.totalDM} 
                targetPercent={50} 
              />
              <GoalProgress 
                label="Cobertura Fondo de Ojo" 
                current={stats.foVigentes} 
                total={stats.totalDM} 
                targetPercent={80} 
              />
              <GoalProgress 
                label="Cobertura ECG Anual" 
                current={stats.ecgVigentes} 
                total={stats.total} 
                targetPercent={90} 
              />
              
              <div className="bg-muted/30 p-4 rounded-lg border border-dashed text-xs text-muted-foreground space-y-2">
                <p className="font-bold text-foreground">Nota de Gestión:</p>
                <p>Las metas están basadas en los estándares MINSAL para el Programa de Salud Cardiovascular. El cumplimiento se calcula sobre la población activa con controles vigentes.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b pb-2">
            <Activity className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-black uppercase tracking-widest opacity-70">Distribución de Riesgo CV</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
            <IndicatorCard
                title="Riesgo Alto"
                value={stats.highRisk.toString()}
                description="Control cada 3 meses"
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

      <UncompensatedPatientsModal
        isOpen={modalState.isOpen}
        onOpenChange={(isOpen) => setModalState({ ...modalState, isOpen })}
        patients={modalState.patients}
        type={modalState.type}
      />
    </div>
  );
}
