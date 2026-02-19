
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
  ArrowUpRight,
  ClipboardList,
  HeartPulse,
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
  Tooltip as RechartsTooltip,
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
import { endOfMonth, format, subMonths, startOfMonth, isBefore, isAfter, startOfDay, add } from "date-fns";
import { es } from "date-fns/locale";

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
      warning: "border-amber-200 bg-amber-50/40",
      error: "border-red-200 bg-red-50/40",
      success: "border-emerald-200 bg-emerald-50/40",
      info: "border-sky-200 bg-sky-50/40",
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
        "relative overflow-hidden transition-all duration-300 group", 
        onClick && "hover:shadow-xl hover:-translate-y-1 cursor-pointer text-left w-full border-2",
        variants[variant],
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/80">{title}</CardTitle>
        <div className={cn("p-2 rounded-xl bg-background shadow-sm border transition-transform group-hover:scale-110", iconColors[variant])}>
            <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black tracking-tighter">{value}</div>
            {onClick && <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-20 group-hover:opacity-100 transition-opacity" />}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 font-medium flex items-center gap-1.5">
          <span className={cn("h-1.5 w-1.5 rounded-full", iconColors[variant], "bg-current opacity-40")} />
          {description}
        </p>
      </CardContent>
      {/* Subtle background pattern/decoration */}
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
};

function GoalProgress({ label, current, total, targetPercent, unit = "%" }: GoalProgressProps) {
  const currentPercent = total > 0 ? (current / total) * 100 : 0;
  const isMeetingGoal = currentPercent >= targetPercent;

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
  const [modalState, setModalState] = React.useState<{
    isOpen: boolean;
    type: 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | null;
    patients: Patient[];
  }>({ isOpen: false, type: null, patients: [] });

  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const containsDiagnostic = (patient: Patient, keyword: string) => {
    const normKey = normalize(keyword);
    return patient.comorbidities?.some(c => normalize(c).includes(normKey)) || false;
  };

  const simulationDate = startOfDay(new Date(2026, 1, 18));

  // Función de parseo robusto compartida
  const parseDateRobust = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    let y, m, d;
    if (parts[0].length === 4) {
      [y, m, d] = parts.map(Number);
    } else {
      [d, m, y] = parts.map(Number);
    }
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return startOfDay(new Date(y, m - 1, d));
  };

  // --- Tendencias Históricas (Últimos 6 meses) ---
  const trendData = React.useMemo(() => {
    if (!rules || !allEncounters.length) return [];

    const months = [];
    for (let i = 5; i >= 0; i--) {
      months.push(subMonths(simulationDate, i));
    }

    return months.map(monthDate => {
      const monthEnd = endOfMonth(monthDate);
      const monthLabel = format(monthDate, "MMM", { locale: es }).toUpperCase();

      const patientsInvolved = patients.filter(p => p.status !== 'Inactivo');
      
      let htaTotal = 0;
      let htaComp = 0;
      let dmTotal = 0;
      let dmComp = 0;

      patientsInvolved.forEach(p => {
        const dateLimit = subMonths(monthEnd, 12);
        
        const lastEncBeforeMonth = allEncounters
          .filter(e => {
            if (e.patientId !== p.id) return false;
            const fecha = parseDateRobust(e.fechaAtencion);
            if (!fecha) return false;
            // Registro debe ser antes del fin de mes Y máximo 12 meses atrás
            return isBefore(fecha, add(monthEnd, {days: 1})) && !isBefore(fecha, dateLimit);
          })
          .sort((a, b) => {
            const da = parseDateRobust(a.fechaAtencion)?.getTime() || 0;
            const db = parseDateRobust(b.fechaAtencion)?.getTime() || 0;
            return db - da;
          })[0];

        if (!lastEncBeforeMonth) return;

        const edad = p.edadAnos || 0;
        const isHTA = containsDiagnostic(p, 'hipertension');
        const isDM = containsDiagnostic(p, 'diabet');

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
  }, [patients, allEncounters, rules, simulationDate]);

  const chartConfig = {
    hta: {
      label: "Compensación HTA",
      color: "hsl(var(--chart-1))",
    },
    dm: {
      label: "Compensación DM2",
      color: "hsl(var(--chart-2))",
    },
  } satisfies ChartConfig;

  const stats = React.useMemo(() => {
    const dateLimit = subMonths(simulationDate, 12);
    
    const activePatients = patients.filter(p => {
      if (p.status === 'Inactivo') return false;
      if (!p.lastEncounterDate) return false;
      const lastDate = parseDateRobust(p.lastEncounterDate);
      if (!lastDate) return false;
      return !isBefore(lastDate, dateLimit);
    });

    const total = activePatients.length;
    
    const hta = activePatients.filter(p => containsDiagnostic(p, 'hipertension'));
    const dm = activePatients.filter(p => containsDiagnostic(p, 'diabet'));
    
    // Solo contar como compensados si tienen el status y el registro es vigente (<12m)
    // (La lógica en patient-summary-card ya pone Sin Datos si no es vigente, 
    // pero aquí reforzamos el filtro sobre activePatients)
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const htaNotComp = hta.filter(p => p.compensationHTA?.status === 'No Compensado');
    const dmNotComp = dm.filter(p => p.compensationDM2?.status === 'No Compensado');

    const htaPercent = hta.length > 0 ? (htaComp / hta.length) * 100 : 0;
    const dmPercent = dm.length > 0 ? (dmComp / dm.length) * 100 : 0;

    const highRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'alto').length;
    const moderateRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'moderado').length;
    const lowRisk = activePatients.filter(p => p.riskLevel?.toLowerCase() === 'bajo').length;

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
  }, [patients, simulationDate]);

  return (
    <div className="space-y-12 pb-20">
      <PageHeader
        title="Panel de Gestión Clínica PSCV"
        description="Monitorización de indicadores, compensación y metas institucionales vigentes."
      />

      {/* Top Indicators - The "Big Numbers" */}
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
            onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
        />
        <IndicatorCard
            title="Meta HbA1c Lograda"
            value={`${stats.dmPercent.toFixed(1)}%`}
            description={`${stats.dmComp} de ${stats.totalDM} pacientes meta`}
            icon={TrendingUp}
            variant="success"
            onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Content Area */}
        <div className="lg:col-span-8 space-y-10">
          
          {/* Section: Comparative Trends */}
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                    <div className="h-8 w-1.5 bg-primary rounded-full" />
                    <h2 className="text-sm font-black uppercase tracking-[0.3em] text-foreground/70">Tendencias de Compensación</h2>
                </div>
                <Badge variant="secondary" className="text-[9px] font-bold uppercase tracking-tight">Últimos 6 Meses</Badge>
            </div>
            <Card className="border-2 shadow-xl p-6 bg-card/30 backdrop-blur-sm">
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
                    <Bar 
                      dataKey="hta" 
                      name="Compensación HTA" 
                      fill="var(--color-hta)" 
                      radius={[6, 6, 0, 0]} 
                      barSize={35}
                    />
                    <Bar 
                      dataKey="dm" 
                      name="Compensación DM2" 
                      fill="var(--color-dm)" 
                      radius={[6, 6, 0, 0]} 
                      barSize={35}
                    />
                  </BarChart>
                </ChartContainer>
            </Card>
          </div>

          {/* Section: Preventive Vigency */}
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
                    variant={stats.ecgVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'ecg', patients: stats.ecgVencidos })}
                />
                <IndicatorCard
                    title="Fondo Ojo Vencido"
                    value={stats.fondoOjoVencidos.length.toString()}
                    description="Tamizaje Retinopatía"
                    icon={Eye}
                    variant={stats.fondoOjoVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'fondoOjo', patients: stats.fondoOjoVencidos })}
                />
                <IndicatorCard
                    title="RAC Fuera de Plazo"
                    value={stats.racVencidos.length.toString()}
                    description="Tamizaje Nefropatía"
                    icon={FlaskConical}
                    variant={stats.racVencidos.length > 0 ? "error" : "default"}
                    onClick={() => setModalState({ isOpen: true, type: 'rac', patients: stats.racVencidos })}
                />
            </div>
          </div>

          {/* Section: Priority Interventions */}
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                    <AlertCircle className="h-6 w-6 text-destructive animate-pulse" />
                    <h2 className="text-xl font-black tracking-tight">Foco en Descompensación</h2>
                </div>
                <Badge variant="outline" className="border-destructive/20 text-destructive bg-destructive/5 font-black uppercase tracking-tighter text-[10px]">Intervención Requerida</Badge>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
                <IndicatorCard
                  title="Diabetes en Riesgo"
                  value={stats.dmNotComp.length.toString()}
                  description="Pacientes sobre meta HbA1c"
                  icon={ShieldAlert}
                  variant="error"
                  onClick={() => setModalState({ isOpen: true, type: 'dm', patients: stats.dmNotComp })}
                  className="py-10 border-l-4 border-l-destructive"
                />
                <IndicatorCard
                  title="Hipertensión en Riesgo"
                  value={stats.htaNotComp.length.toString()}
                  description="Pacientes sobre meta de P.A."
                  icon={ShieldAlert}
                  variant="warning"
                  onClick={() => setModalState({ isOpen: true, type: 'hta', patients: stats.htaNotComp })}
                  className="py-10 border-l-4 border-l-amber-500"
                />
            </div>
          </div>
        </div>

        {/* Sidebar Style Area: Goals and Targets */}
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
                label="Cobertura Fondo Ojo" 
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
              
              <div className="mt-8 p-5 bg-primary/5 rounded-2xl border border-primary/10 space-y-3">
                <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-primary">Nota de Gestión</span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground italic font-medium">
                    "El cumplimiento de estas metas impacta directamente en la calidad de vida de los pacientes y en el presupuesto institucional asignado al programa."
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Risk Distribution Bottom Bar */}
      <div className="space-y-6 pt-6 border-t">
        <div className="flex items-center gap-3 px-1">
            <div className="h-8 w-1.5 bg-muted-foreground/30 rounded-full" />
            <h2 className="text-sm font-black uppercase tracking-[0.3em] text-foreground/50">Distribución de Riesgo Cardiovascular</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
            <IndicatorCard
                title="Riesgo Alto"
                value={stats.highRisk.toString()}
                description="Pacientes con control trimestral"
                icon={ShieldAlert}
                variant={stats.highRisk > 0 ? "error" : "default"}
            />
            <IndicatorCard
                title="Riesgo Moderado"
                value={stats.moderateRisk.toString()}
                description="Pacientes con control semestral"
                icon={ShieldCheck}
                variant="warning"
            />
            <IndicatorCard
                title="Riesgo Bajo"
                value={stats.lowRisk.toString()}
                description="Pacientes con control anual"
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
