"use client";

import * as React from "react";
import type { Patient, Encounter } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Activity,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  AlertCircle,
  Eye,
  FlaskConical,
  Target,
  HeartPulse,
  Lock,
  UserMinus,
  BrainCircuit,
  ArrowUpRight,
  ClipboardList
} from "lucide-react";
import { UncompensatedPatientsModal } from "./uncompensated-patients-modal";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { endOfMonth, format, subMonths, isBefore, add, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { isPatientBajoControl, hasDiagnostic, parseDateRobust, SIMULATION_DATE } from "@/lib/clinical-computations";
import { useUserProfile } from "@/hooks/use-user-profile";
import { calculateAbandonmentRisk } from "@/lib/predictive-analytics";

type IndicatorCardProps = {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  variant?: "default" | "warning" | "error" | "success" | "info";
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
};

function IndicatorCard({
  title,
  value,
  description,
  icon: Icon,
  variant = "default",
  onClick,
  className,
  disabled
}: IndicatorCardProps) {
  const CardComponent = (onClick && !disabled) ? "button" : "div";

  const variants = {
      default: "border-white/20 dark:border-white/10 shadow-lg bg-background/50 backdrop-blur-md",
      warning: "border-amber-200/50 bg-amber-50/40 dark:bg-amber-950/20 backdrop-blur-md shadow-lg",
      error: "border-red-200/50 bg-red-50/40 dark:bg-red-950/20 backdrop-blur-md shadow-lg",
      success: "border-emerald-200/50 bg-emerald-50/40 dark:bg-emerald-950/20 backdrop-blur-md shadow-lg",
      info: "border-sky-200/50 bg-sky-50/40 dark:bg-sky-950/20 backdrop-blur-md shadow-lg",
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
      onClick={disabled ? undefined : onClick} 
      className={cn(
        "relative overflow-hidden transition-all duration-300 group", 
        (onClick && !disabled) && "hover:shadow-xl hover:-translate-y-1 cursor-pointer text-left w-full border-2",
        variants[variant],
        disabled && "opacity-50 grayscale cursor-not-allowed",
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/80">{title}</CardTitle>
        <div className={cn("p-2 rounded-xl bg-background shadow-sm border transition-transform group-hover:scale-110", iconColors[variant])}>
            {disabled ? <Lock className="h-4 w-4 text-muted-foreground" /> : <Icon className="h-4 w-4" />}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black tracking-tighter">{disabled ? "---" : value}</div>
            {(onClick && !disabled) && <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-20 group-hover:opacity-100 transition-opacity" />}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 font-medium flex items-center gap-1.5">
          <span className={cn("h-1.5 w-1.5 rounded-full", iconColors[variant], "bg-current opacity-40")} />
          {disabled ? "Acceso restringido para su rol" : description}
        </p>
      </CardContent>
      <div className="absolute -right-4 -bottom-4 opacity-[0.03] pointer-events-none group-hover:scale-110 transition-transform">
          <Icon className="h-24 w-24" />
      </div>
    </Card>
  );
}

type GoalProgressProps = {
  label: string;
  current: number;
  total: number;
  targetPercent: number;
  unit?: string;
  disabled?: boolean;
};

function GoalProgress({ label, current, total, targetPercent, unit = "%", disabled }: GoalProgressProps) {
  const currentPercent = total > 0 ? (current / total) * 100 : 0;
  const isMeetingGoal = currentPercent >= targetPercent;

  if (disabled) {
      return (
          <div className="space-y-3 opacity-40">
              <div className="flex justify-between items-end">
                  <p className="text-sm font-bold">{label}</p>
                  <Lock className="h-3.5 w-3.5" />
              </div>
              <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-slate-300 w-1/4" />
              </div>
          </div>
      )
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-end">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-foreground">{label}</p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-tighter">
                Actual: {currentPercent.toFixed(1)}{unit}
            </span>
            <span className="text-[10px] text-muted-foreground opacity-30">|</span>
            <span className="text-[10px] text-primary font-black uppercase tracking-tighter">
                Meta: {targetPercent}{unit}
            </span>
          </div>
        </div>
        <div className={cn(
          "text-[10px] font-black px-2.5 py-1 rounded-lg border shadow-sm",
          isMeetingGoal ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
        )}>
          {current} / {total}
        </div>
      </div>
      <Progress value={currentPercent} className="h-2.5 bg-muted border" />
    </div>
  );
}

type DashboardClientProps = {
  patients: Patient[];
  allEncounters: Encounter[];
};

export function DashboardClient({ patients, allEncounters }: DashboardClientProps) {
  const { rules } = useClinicalRules();
  const { isAdmin, isClinico, isLoading: isProfileLoading } = useUserProfile();
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | 'churn' | 'ai-churn' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });

  const hasClinicalAccess = isAdmin || isClinico;

  const trendData = React.useMemo(() => {
    if (!rules || !allEncounters.length || !hasClinicalAccess) return [];

    const months = [];
    for (let i = 5; i >= 0; i--) {
      months.push(subMonths(SIMULATION_DATE, i));
    }

    return months.map(monthDate => {
      const monthEnd = endOfMonth(monthDate);
      const monthLabel = format(monthDate, "MMM", { locale: es }).toUpperCase();
      const dateLimit = subMonths(monthEnd, 12);

      const activeAtThatTime = patients.filter(p => {
        if (p.status === 'Inactivo') return false; 
        const pDate = parseDateRobust(p.lastEncounterDate);
        if (!pDate) return false;
        return !isBefore(pDate, dateLimit) && isBefore(pDate, add(monthEnd, { days: 1 }));
      });
      
      let htaTotal = 0;
      let htaComp = 0;
      let dmTotal = 0;
      let dmComp = 0;

      activeAtThatTime.forEach(p => {
        const lastEncBeforeMonth = allEncounters
          .filter(e => {
            if (e.patientId !== p.id) return false;
            const fecha = parseDateRobust(e.fechaAtencion);
            return fecha && isBefore(fecha, add(monthEnd, {days: 1})) && !isBefore(fecha, dateLimit);
          })
          .sort((a, b) => {
            const da = parseDateRobust(a.fechaAtencion)?.getTime() || 0;
            const db = parseDateRobust(b.fechaAtencion)?.getTime() || 0;
            return db - da;
          })[0];

        if (!lastEncBeforeMonth) return;

        const edad = p.edadAnos || 0;
        const isHTA = hasDiagnostic(p, 'hta');
        const isDM = hasDiagnostic(p, 'dm');

        if (isHTA) {
          htaTotal++;
          const metaHTA = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
          if (lastEncBeforeMonth.presionSistolica != null && lastEncBeforeMonth.presionDiastolica != null) {
            if (lastEncBeforeMonth.presionSistolica < metaHTA.pas && lastEncBeforeMonth.presionDiastolica < metaHTA.pad) {
              htaComp++;
            }
          }
        }

        if (isDM) {
          dmTotal++;
          const metaDM = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
          if (lastEncBeforeMonth.resultadoHemoglobinaGlicosilada != null) {
            if (lastEncBeforeMonth.resultadoHemoglobinaGlicosilada < metaDM) {
              dmComp++;
            }
          }
        }
      });

      return {
        month: monthLabel,
        hta: htaTotal > 0 ? Math.round((htaComp / htaTotal) * 100) : 0,
        dm: dmTotal > 0 ? Math.round((dmComp / dmTotal) * 100) : 0,
      };
    });
  }, [patients, allEncounters, rules, hasClinicalAccess]);

  const chartConfig = {
    hta: { label: "Compensación HTA", color: "hsl(var(--chart-1))" },
    dm: { label: "Compensación DM2", color: "hsl(var(--chart-2))" },
  } satisfies ChartConfig;

  const stats = React.useMemo(() => {
    const activePatients = patients.filter(p => isPatientBajoControl(p));
    const total = activePatients.length;
    
    const hta = activePatients.filter(p => hasDiagnostic(p, 'hta'));
    const dm = activePatients.filter(p => hasDiagnostic(p, 'dm'));
    
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htaNotComp = hta.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dm.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = hta.length > 0 ? (htaComp / hta.length) * 100 : 0;
    const dmPercent = dm.length > 0 ? (dmComp / dm.length) * 100 : 0;

    const ecgVigentes = activePatients.filter(p => p.vigencias?.ecg?.status === 'Vigente').length;
    const foVigentes = activePatients.filter(p => p.vigencias?.fondoOjo?.status === 'Vigente').length;

    const ecgVencidos = activePatients.filter(p => p.vigencias?.ecg?.status === 'Atrasado');
    const fondoOjoVencidos = activePatients.filter(p => p.vigencias?.fondoOjo?.status === 'Atrasado');
    const racVencidos = activePatients.filter(p => p.vigencias?.rac?.status === 'Atrasado');

    const desertores = activePatients.filter(p => {
       const d = parseDateRobust(p.lastEncounterDate);
       if (!d) return true;
       return differenceInDays(SIMULATION_DATE, d) > 365;
    });

    const highAbandonmentRiskPatients = activePatients.filter(p => {
       const pEncounters = allEncounters.filter(e => e.patientId === p.id);
       const risk = calculateAbandonmentRisk(p, pEncounters);
       return risk >= 80; // Críticamente alto predictor (>80%)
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
      ecgVencidos,
      fondoOjoVencidos,
      racVencidos,
      ecgVigentes,
      foVigentes,
      desertores,
      highAbandonmentRiskPatients,
      highRisk: activePatients.filter(p => p.riskLevel === 'Alto').length,
      moderateRisk: activePatients.filter(p => p.riskLevel === 'Moderado').length,
      lowRisk: activePatients.filter(p => p.riskLevel === 'Bajo').length,
    };
  }, [patients]);

  // Garantizar que la verificación de roles ha concluido antes de pintar candados prematuros
  // Al estar aquí abajo, se respeta la declaración fija de hooks superior
  if (isProfileLoading) {
      return (
         <div className="w-full space-y-8 animate-pulse p-4">
             <div className="h-40 w-full bg-muted/60 rounded-3xl" />
             <div className="h-96 w-full bg-muted/60 rounded-3xl" />
         </div>
      );
  }

  return (
    <div className="space-y-12 pb-20">
      <PageHeader
        title="Panel de Gestión Clínica PSCV"
        description="Monitorización de indicadores, compensación y metas institucionales vigentes."
      />

      <div className="grid gap-6 md:grid-cols-3">
        <IndicatorCard
            title="Población Bajo Control"
            value={stats.total.toString()}
            description="Pacientes con registro vigente (<12 meses)"
            icon={Users}
        />
        <IndicatorCard
            title="Meta P.A. Lograda"
            value={`${stats.htaPercent.toFixed(1)}%`}
            description={`${stats.htaComp} de ${stats.totalHTA} pacientes meta`}
            icon={HeartPulse}
            variant="success"
            disabled={!hasClinicalAccess}
            onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
        />
        <IndicatorCard
            title="Meta HbA1c Lograda"
            value={`${stats.dmPercent.toFixed(1)}%`}
            description={`${stats.dmComp} de ${stats.totalDM} pacientes meta`}
            icon={TrendingUp}
            variant="success"
            disabled={!hasClinicalAccess}
            onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-10">
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                    <div className="h-8 w-1.5 bg-primary rounded-full" />
                    <h2 className="text-sm font-black uppercase tracking-[0.3em] text-foreground/70">Tendencias de Compensación</h2>
                </div>
                <Badge variant="secondary" className="text-[9px] font-bold uppercase tracking-tight">Últimos 6 Meses</Badge>
            </div>
            <Card className="border-2 shadow-xl p-6 bg-card/30 backdrop-blur-sm relative">
                {!hasClinicalAccess && (
                    <div className="absolute inset-0 z-10 bg-background/60 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6">
                        <Lock className="h-10 w-10 text-muted-foreground mb-4" />
                        <h3 className="font-bold text-lg">Visualización Restringida</h3>
                        <p className="text-sm text-muted-foreground max-w-xs">Las tendencias clínicas solo son visibles para usuarios con perfil Clínico o Administrador.</p>
                    </div>
                )}
                <ChartContainer config={chartConfig} className="h-[300px] w-full">
                  <BarChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                    <XAxis 
                      dataKey="month" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10, fontWeight: 700 }}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                      domain={[0, 100]}
                      unit="%"
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }} />
                    <Bar dataKey="hta" name="Compensación HTA" fill="var(--color-hta)" radius={[6, 6, 0, 0]} barSize={35} />
                    <Bar dataKey="dm" name="Compensación DM2" fill="var(--color-dm)" radius={[6, 6, 0, 0]} barSize={35} />
                  </BarChart>
                </ChartContainer>
            </Card>
          </div>

          <div className="space-y-6">
            <div className="flex items-center gap-3 px-1">
                <div className="h-8 w-1.5 bg-primary rounded-full" />
                <h2 className="text-sm font-black uppercase tracking-[0.3em] text-foreground/70">Seguimiento de Vigencias</h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
                <IndicatorCard
                    title="ECG Pendientes"
                    value={stats.ecgVencidos.length.toString()}
                    description="Tamizaje CV Anual"
                    icon={Activity}
                    disabled={!hasClinicalAccess}
                    variant={stats.ecgVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'ecg', patients: stats.ecgVencidos })}
                />
                <IndicatorCard
                    title="Fondo Ojo Vencido"
                    value={stats.fondoOjoVencidos.length.toString()}
                    description="Tamizaje Retinopatía"
                    icon={Eye}
                    disabled={!hasClinicalAccess}
                    variant={stats.fondoOjoVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'fondoOjo', patients: stats.fondoOjoVencidos })}
                />
                <IndicatorCard
                    title="RAC Fuera de Plazo"
                    value={stats.racVencidos.length.toString()}
                    description="Tamizaje Nefropatía"
                    icon={FlaskConical}
                    disabled={!hasClinicalAccess}
                    variant={stats.racVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'rac', patients: stats.racVencidos })}
                />
            </div>

            <div className="pt-4 border-t border-dashed">
                <div className="flex items-center gap-3 px-1 mb-6 mt-2">
                    <BrainCircuit className="h-6 w-6 text-purple-600" />
                    <h2 className="text-sm font-black uppercase tracking-[0.3em] text-purple-700/80">Inteligencia Clínica (Predictiva)</h2>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                    <IndicatorCard
                        title="Alertas de Abandono (Churn Real)"
                        value={stats.desertores.length.toString()}
                        description="Sin control en >12 meses"
                        icon={UserMinus}
                        disabled={!hasClinicalAccess}
                        variant={stats.desertores.length > 0 ? "error" : "default"}
                        onClick={() => setModalState({ isOpen: true, type: 'churn', patients: stats.desertores })}
                    />
                    <IndicatorCard
                        title="Riesgo Algorítmico Fuga (>80%)"
                        value={stats.highAbandonmentRiskPatients.length.toString()}
                        description="Posibilidad teórica basada en conducta 12m"
                        icon={BrainCircuit}
                        disabled={!hasClinicalAccess}
                        variant={stats.highAbandonmentRiskPatients.length > 0 ? "warning" : "default"}
                        onClick={() => setModalState({ isOpen: true, type: 'ai-churn', patients: stats.highAbandonmentRiskPatients })}
                        className="border-purple-200/50 bg-purple-50/40 dark:bg-purple-950/20"
                    />
                </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <Card className="h-full border-2 border-primary/10 shadow-xl bg-card/50 backdrop-blur-sm overflow-hidden sticky top-24">
            <div className="absolute top-0 left-0 w-full h-1 bg-primary" />
            <CardHeader className="pb-8">
              <CardTitle className="flex items-center gap-3 text-lg font-black uppercase tracking-tighter">
                <Target className="h-6 w-6 text-primary" />
                Metas Mensuales
              </CardTitle>
              <CardDescription className="text-xs font-medium">
                Estado actual frente a los compromisos de gestión MINSAL.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-10">
              <GoalProgress label="Compensación HTA" current={stats.htaComp} total={stats.totalHTA} targetPercent={70} disabled={!hasClinicalAccess} />
              <GoalProgress label="Compensación DM2" current={stats.dmComp} total={stats.totalDM} targetPercent={50} disabled={!hasClinicalAccess} />
              <GoalProgress label="Cobertura Fondo Ojo" current={stats.foVigentes} total={stats.totalDM} targetPercent={80} disabled={!hasClinicalAccess} />
              <GoalProgress label="Cobertura ECG Anual" current={stats.ecgVigentes} total={stats.total} targetPercent={90} disabled={!hasClinicalAccess} />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="space-y-6 pt-6 border-t">
        <div className="flex items-center gap-3 px-1">
            <div className="h-8 w-1.5 bg-muted-foreground/30 rounded-full" />
            <h2 className="text-sm font-black uppercase tracking-[0.3em] text-foreground/50">Distribución de Riesgo Cardiovascular</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
            <IndicatorCard 
                title="Riesgo Alto" 
                value={stats.highRisk.toString()} 
                description="Control trimestral" 
                icon={ShieldAlert} 
                disabled={!hasClinicalAccess}
                variant={stats.highRisk > 0 ? "error" : "default"} 
            />
            <IndicatorCard 
                title="Riesgo Moderado" 
                value={stats.moderateRisk.toString()} 
                description="Control semestral" 
                icon={ShieldCheck} 
                disabled={!hasClinicalAccess}
                variant="warning" 
            />
            <IndicatorCard 
                title="Riesgo Bajo" 
                value={stats.lowRisk.toString()} 
                description="Control anual" 
                icon={ShieldCheck} 
                disabled={!hasClinicalAccess}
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