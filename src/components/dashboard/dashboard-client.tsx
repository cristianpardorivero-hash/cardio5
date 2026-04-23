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
import { Button } from "@/components/ui/button";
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
  ClipboardList,
  Network,
  Maximize2,
  Minimize2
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
import { isPatientBajoControl, hasDiagnostic, parseDateRobust, SIMULATION_DATE, normalize } from "@/lib/clinical-computations";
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
  onClick?: () => void;
};

function GoalProgress({ label, current, total, targetPercent, unit = "%", disabled, onClick }: GoalProgressProps) {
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
    <div 
      className={cn("space-y-3", (onClick && !disabled) && "cursor-pointer group hover:bg-neutral-50 dark:hover:bg-neutral-900 border border-transparent hover:border-border/50 transition-all p-3 -mx-3 rounded-2xl")}
      onClick={(onClick && !disabled) ? onClick : undefined}
    >
      <div className="flex justify-between items-end">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{label}</p>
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
    type: 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | 'podologia' | 'churn' | 'ai-churn' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });
  const [sectorFilter, setSectorFilter] = React.useState<string>("all");
  const [isPresentationMode, setIsPresentationMode] = React.useState(false);

  const hasClinicalAccess = isAdmin || isClinico;

  // Optimización Crítica: Pre-armar diccionario O(1) para evitar 56 Millones de operaciones
  const encountersByPatient = React.useMemo(() => {
    const map = new Map<string, Encounter[]>();
    for (const e of allEncounters) {
      if (!map.has(e.patientId)) map.set(e.patientId, []);
      map.get(e.patientId)!.push(e);
    }
    return map;
  }, [allEncounters]);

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
        const pEncs = encountersByPatient.get(p.id) || [];
        const lastEncBeforeMonth = pEncs
          .filter(e => {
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
    const basePatients = sectorFilter === 'all' 
        ? patients 
        : patients.filter(p => p.sector === sectorFilter);

    // El Programa de Salud Cardiovascular se restringe exclusivamente a pacientes con HTA o DM2 
    // (según las indicaciones de la usuaria, ignorar a quienes entraron por otras causas y no tienen estos diagnósticos)
    const filteredPatients = basePatients.filter(p => hasDiagnostic(p, 'hta') || hasDiagnostic(p, 'dm'));

    const activePatients = filteredPatients.filter(p => isPatientBajoControl(p));
    const total = filteredPatients.length;
    const totalActive = activePatients.length;
    
    // Poblaciones Objetivo Globales (Unificando con hasDiagnostic)
    const hta = filteredPatients.filter(p => hasDiagnostic(p, 'hta'));
    const dm = filteredPatients.filter(p => hasDiagnostic(p, 'dm'));
    
    // Numerador: Pacientes que (TIENEN EL DIAGNÓSTICO) && (ESTÁN BAJO CONTROL) && (ESTÁN COMPENSADOS)
    const htaComp = hta.filter(p => isPatientBajoControl(p) && p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => isPatientBajoControl(p) && p.compensationDM2?.status === 'Compensado').length;

    const htaActive = hta.filter(p => isPatientBajoControl(p));
    const dmActive = dm.filter(p => isPatientBajoControl(p));

    const htaNotComp = htaActive.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dmActive.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = htaActive.length > 0 ? (htaComp / htaActive.length) * 100 : 0;
    const dmPercent = dmActive.length > 0 ? (dmComp / dmActive.length) * 100 : 0;

    // Seguimiento de Vigencias
    const ecgVigentes = activePatients.filter(p => p.vigencias?.ecg?.status === 'Vigente').length;
    const ecgVencidos = activePatients.filter(p => p.vigencias?.ecg?.status !== 'Vigente'); // Incluye Atrasado y Sin Registro

    // FO solo para Diabéticos o HTA severos (acorde a reglas típicas, pero por ahora medimos sobre la población con DM u otros que lo requieran)
    const poblacionRequiereFO = dm; 
    const foVigentes = poblacionRequiereFO.filter(p => p.vigencias?.fondoOjo?.status === 'Vigente').length;
    const fondoOjoVencidos = poblacionRequiereFO.filter(p => p.vigencias?.fondoOjo?.status !== 'Vigente');

    // RAC (Microalbuminuria) típicamente para diabéticos o hipertensos 
    const poblacionRequiereRAC = activePatients.filter(p => hasDiagnostic(p, 'dm') || hasDiagnostic(p, 'hta'));
    const racVigentes = poblacionRequiereRAC.filter(p => p.vigencias?.rac?.status === 'Vigente').length;
    const racVencidos = poblacionRequiereRAC.filter(p => p.vigencias?.rac?.status !== 'Vigente');

    const desertores = filteredPatients.filter(p => {
       if (p.status === 'Fallecido' || p.status === 'Trasladado') return false;
       const d = parseDateRobust(p.lastEncounterDate);
       if (!d) return true;
       return differenceInDays(SIMULATION_DATE, d) > 365;
    });

    const highAbandonmentRiskPatients = activePatients.filter(p => {
       const pEncounters = encountersByPatient.get(p.id) || [];
       const risk = calculateAbandonmentRisk(p, pEncounters);
       return risk >= 80; // Críticamente alto predictor (>80%)
    });

    const podologiaVencidos = dmActive.filter(p => {
       const encs = encountersByPatient.get(p.id) || [];
       return !encs.some(e => {
           const d = parseDateRobust(e.fechaAtencion);
           if (!d || differenceInDays(SIMULATION_DATE, d) > 365) return false;
           const typeStr = e.professional?.type?.toLowerCase() || '';
           if (typeStr.includes('podolog') || typeStr.includes('podóloga') || typeStr.includes('podólogo')) return true;
           const diags = (e.diagnosticos || []).map(d => normalize(d));
           return diags.some(d => d.includes('podolog') || d.includes('onicecto') || d.includes('desbastado'));
       });
    });
    
    const podologiaVigentes = dmActive.length - podologiaVencidos.length;

    return {
      total,
      totalActive,
      totalHTA: htaActive.length,
      totalDM: dmActive.length,
      htaComp,
      dmComp,
      htaNotComp,
      dmNotComp,
      htaPercent,
      dmPercent,
      ecgVigentes,
      ecgVencidos,
      foVigentes,
      fondoOjoVencidos,
      racVigentes,
      racVencidos,
      desertores,
      highAbandonmentRiskPatients,
      podologiaVigentes,
      podologiaVencidos,
      highRisk: activePatients.filter(p => p.riskLevel === 'Alto').length,
      moderateRisk: activePatients.filter(p => p.riskLevel === 'Moderado').length,
      lowRisk: activePatients.filter(p => p.riskLevel === 'Bajo').length,
    };
  }, [patients, sectorFilter, rules]);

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
      >
        <div className="flex items-center gap-4 bg-background/40 p-1.5 rounded-2xl border shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-2 pl-3 mr-1">
                <Network className="h-4 w-4 text-primary" />
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/80">Filtrar por Sector</span>
            </div>
            <select 
                value={sectorFilter} 
                onChange={(e) => setSectorFilter(e.target.value)}
                title="Filtrar por Sector"
                className="bg-transparent border-none text-[11px] font-black uppercase tracking-widest focus:ring-0 cursor-pointer pr-4"
            >
                <option value="all">Todos los Sectores</option>
                <option value="Azul">Sector Azul</option>
                <option value="Rojo">Sector Rojo</option>
                <option value="Amarillo">Sector Amarillo</option>
                <option value="Sin Sector">Sin Sector Asignado</option>
            </select>
            <div className="h-4 w-px bg-border mx-1" />
            <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 rounded-xl hover:bg-primary/10 hover:text-primary transition-colors"
                onClick={() => setIsPresentationMode(true)}
                title="Modo Presentación"
            >
                <Maximize2 className="h-4 w-4" />
            </Button>
        </div>
      </PageHeader>

      <div className="grid gap-6 md:grid-cols-3">
        <IndicatorCard
            title="Pacientes Bajo Control"
            value={stats.totalActive.toString()}
            description={`De un total de ${stats.total} registrados`}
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

                {/* AI clinical Insights */}
                <div className="mt-8 pt-8 border-t border-dashed relative">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-purple-500 rounded-lg text-white shadow-lg shadow-purple-200">
                            <BrainCircuit className="h-4 w-4" />
                        </div>
                        <div>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-700">Asistente de IA Insights</h3>
                            <p className="text-xs font-medium text-muted-foreground">Análisis automatizado de la población actual.</p>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-purple-500/5 hover:bg-purple-500/10 transition-colors p-4 rounded-2xl border border-purple-500/20 relative group overflow-hidden">
                            <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:scale-125 transition-transform">
                                <Activity className="h-10 w-10 text-purple-600" />
                            </div>
                            <p className="text-xs leading-relaxed font-bold text-purple-900/80">
                                <span className="text-purple-600">Sugerencia:</span> Se observa una brecha del <span className="font-black text-purple-700">{Math.round(100 - stats.htaPercent)}%</span> en compensación de HTA. El grupo de Riesgo Alto es el más afectado en el Sector {sectorFilter === 'all' ? 'General' : sectorFilter}.
                            </p>
                        </div>
                        <div className="bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors p-4 rounded-2xl border border-emerald-500/20 relative group overflow-hidden">
                             <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:scale-125 transition-transform">
                                <TrendingUp className="h-10 w-10 text-emerald-600" />
                            </div>
                            <p className="text-xs leading-relaxed font-bold text-emerald-900/80">
                                <span className="text-emerald-600">Alerta de Cobertura:</span> La cobertura de Fondo de Ojo está en <span className="font-black text-emerald-700">{Math.round((stats.foVigentes/stats.totalDM)*100)}%</span>. Se recomienda priorizar citas de enfermería para tamizaje esta semana.
                            </p>
                        </div>
                    </div>
                </div>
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
              <GoalProgress label="Compensación HTA" current={stats.htaComp} total={stats.totalHTA} targetPercent={71} disabled={!hasClinicalAccess} onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })} />
              <GoalProgress label="Compensación DM2" current={stats.dmComp} total={stats.totalDM} targetPercent={50} disabled={!hasClinicalAccess} onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })} />
              <GoalProgress label="Cobertura Fondo Ojo" current={stats.foVigentes} total={stats.totalDM} targetPercent={80} disabled={!hasClinicalAccess} onClick={() => setModalState({ isOpen: true, type: 'fondoOjo', patients: stats.fondoOjoVencidos })} />
              <GoalProgress label="Cobertura Podología" current={stats.podologiaVigentes} total={stats.totalDM} targetPercent={30} disabled={!hasClinicalAccess} onClick={() => setModalState({ isOpen: true, type: 'podologia', patients: stats.podologiaVencidos })} />
              <GoalProgress label="Cobertura ECG Anual" current={stats.ecgVigentes} total={stats.total} targetPercent={90} disabled={!hasClinicalAccess} onClick={() => setModalState({ isOpen: true, type: 'ecg', patients: stats.ecgVencidos })} />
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

      {/* Full Screen Presentation Mode Overlay */}
      {isPresentationMode && (
          <div className="fixed inset-0 z-[100] bg-background flex flex-col p-12 overflow-y-auto animate-in fade-in zoom-in duration-300">
              <div className="flex justify-between items-start mb-16">
                  <div className="space-y-2">
                       <h1 className="text-5xl font-black uppercase tracking-tighter">Estado de Gestión Clínica</h1>
                       <p className="text-xl text-muted-foreground font-medium uppercase tracking-widest">
                           {sectorFilter === 'all' ? 'Consolidado Institucional' : `Sector ${sectorFilter}`} • {format(SIMULATION_DATE, "MMMM yyyy", { locale: es })}
                       </p>
                  </div>
                  <Button variant="outline" size="lg" onClick={() => setIsPresentationMode(false)} className="rounded-2xl border-2 font-black uppercase tracking-widest gap-2">
                      <Minimize2 className="h-5 w-5" /> Salir de Presentación
                  </Button>
              </div>

              <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4 mb-20">
                  <div className="bg-card border-4 border-primary/20 rounded-[40px] p-10 shadow-2xl space-y-4">
                      <div className="text-sm font-black uppercase tracking-[0.3em] text-muted-foreground">Población</div>
                      <div className="text-8xl font-black tracking-tighter text-primary">{stats.total}</div>
                      <p className="text-lg font-bold text-muted-foreground/60">Pacientes Activos</p>
                  </div>
                  <div className="bg-card border-4 border-emerald-500/20 rounded-[40px] p-10 shadow-2xl space-y-4">
                      <div className="text-sm font-black uppercase tracking-[0.3em] text-emerald-600">Compensación HTA</div>
                      <div className="text-8xl font-black tracking-tighter text-emerald-600">{stats.htaPercent.toFixed(0)}%</div>
                      <p className="text-lg font-bold text-muted-foreground/60">Meta Lograda</p>
                  </div>
                  <div className="bg-card border-4 border-emerald-500/20 rounded-[40px] p-10 shadow-2xl space-y-4">
                      <div className="text-sm font-black uppercase tracking-[0.3em] text-emerald-600">Compensación DM2</div>
                      <div className="text-8xl font-black tracking-tighter text-emerald-600">{stats.dmPercent.toFixed(0)}%</div>
                      <p className="text-lg font-bold text-muted-foreground/60">Meta Lograda</p>
                  </div>
                  <div className="bg-card border-4 border-purple-500/20 rounded-[40px] p-10 shadow-2xl space-y-4">
                      <div className="text-sm font-black uppercase tracking-[0.3em] text-purple-600">Riesgo Fuga</div>
                      <div className="text-8xl font-black tracking-tighter text-purple-600">{stats.highAbandonmentRiskPatients.length}</div>
                      <p className="text-lg font-bold text-muted-foreground/60">Alertas Críticas IA</p>
                  </div>
              </div>

               <div className="grid gap-12 lg:grid-cols-2 flex-1 min-h-[400px]">
                  <Card className="rounded-[40px] border-4 p-12 shadow-2xl bg-card/50">
                      <h3 className="text-2xl font-black uppercase tracking-widest mb-12">Metas Institucionales PSCV</h3>
                      <div className="space-y-16">
                          <div className="space-y-6">
                              <div className="flex justify-between items-end">
                                  <span className="text-xl font-bold uppercase tracking-widest">Cobertura Fondo Ojo</span>
                                  <span className="text-3xl font-black text-primary">{Math.round((stats.foVigentes/stats.totalDM)*100)}%</span>
                              </div>
                              <Progress value={(stats.foVigentes/stats.totalDM)*100} className="h-6 rounded-full bg-muted border-2" />
                          </div>
                          <div className="space-y-6">
                              <div className="flex justify-between items-end">
                                  <span className="text-xl font-bold uppercase tracking-widest">Cobertura ECG Anual</span>
                                  <span className="text-3xl font-black text-primary">{Math.round((stats.ecgVigentes/stats.total)*100)}%</span>
                              </div>
                              <Progress value={(stats.ecgVigentes/stats.total)*100} className="h-6 rounded-full bg-muted border-2" />
                          </div>
                      </div>
                  </Card>
                  
                  <Card className="rounded-[40px] border-4 p-12 shadow-2xl bg-card border-primary/10">
                       <h3 className="text-2xl font-black uppercase tracking-widest mb-12">Distribución de Riesgo</h3>
                       <div className="grid grid-cols-3 gap-6 h-full pb-12">
                           <div className="flex flex-col items-center justify-center p-8 bg-red-500/10 rounded-3xl border-2 border-red-500/20">
                               <div className="text-5xl font-black text-red-600">{stats.highRisk}</div>
                               <div className="text-xs font-black uppercase mt-2 tracking-widest text-red-600">Riesgo Alto</div>
                           </div>
                           <div className="flex flex-col items-center justify-center p-8 bg-amber-500/10 rounded-3xl border-2 border-amber-500/20">
                               <div className="text-5xl font-black text-amber-600">{stats.moderateRisk}</div>
                               <div className="text-xs font-black uppercase mt-2 tracking-widest text-amber-600">Riesgo Mod.</div>
                           </div>
                           <div className="flex flex-col items-center justify-center p-8 bg-sky-500/10 rounded-3xl border-2 border-sky-500/20">
                               <div className="text-5xl font-black text-sky-600">{stats.lowRisk}</div>
                               <div className="text-xs font-black uppercase mt-2 tracking-widest text-sky-600">Riesgo Bajo</div>
                           </div>
                       </div>
                  </Card>
               </div>
          </div>
      )}
    </div>
  );
}