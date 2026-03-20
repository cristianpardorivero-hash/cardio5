"use client";

import * as React from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { Encounter } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { usePatient } from "@/hooks/use-patients";

type HistoricalDataChartProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  encounters: Encounter[];
  patientId: string;
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-background border rounded-lg p-2 shadow-sm">
        <p className="label font-bold">{`${format(new Date(label), "PPP", { locale: es })}`}</p>
        {payload.map((p: any, index: number) => (
          <p key={index} style={{ color: p.color }}>
            {`${p.name}: ${p.value}`}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function HistoricalDataChart({
  isOpen,
  onOpenChange,
  encounters,
  patientId,
}: HistoricalDataChartProps) {
  const { rules } = useClinicalRules();
  const { patient } = usePatient(patientId);

  const chartData = React.useMemo(() => {
    return encounters
      .filter(
        (e) =>
          e.fechaAtencion &&
          (e.resultadoHemoglobinaGlicosilada != null ||
            (e.presionSistolica != null && e.presionDiastolica != null))
      )
      .map((e) => ({
        date: e.fechaAtencion,
        hba1c: e.resultadoHemoglobinaGlicosilada,
        systolic: e.presionSistolica,
        diastolic: e.presionDiastolica,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [encounters]);

  const hba1cData = React.useMemo(
    () => chartData.filter((d) => d.hba1c != null),
    [chartData]
  );
  const paData = React.useMemo(
    () => chartData.filter((d) => d.systolic != null && d.diastolic != null),
    [chartData]
  );

  const edad = patient?.edadAnos ?? 0;
  const hba1cGoal =
    edad >= 80 ? rules?.metasDM2.mayorIgual80.hba1c : rules?.metasDM2.menor80.hba1c;
  const htaGoal =
    edad >= 80 ? rules?.metasHTA.mayorIgual80 : rules?.metasHTA.menor80;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[70vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Evolución Histórica</DialogTitle>
          <DialogDescription>
            Gráficos de la evolución de los principales indicadores del paciente.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="hba1c" className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="hba1c">Hb Glicosilada (HbA1c)</TabsTrigger>
            <TabsTrigger value="pa">Presión Arterial</TabsTrigger>
          </TabsList>
          <TabsContent value="hba1c" className="flex-1 min-h-0 mt-4">
            {hba1cData.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hba1cData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(date) => format(new Date(date), "dd/MM/yy")}
                    padding={{ left: 20, right: 20 }}
                  />
                  <YAxis
                    domain={['dataMin - 0.5', 'dataMax + 0.5']}
                    tickFormatter={(value) => `${value.toFixed(1)}%`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="hba1c"
                    name="HbA1c"
                    stroke="hsl(var(--chart-1))"
                    strokeWidth={2}
                    dot={{ r: 5 }}
                    activeDot={{ r: 8 }}
                  />
                  {hba1cGoal && (
                    <ReferenceLine
                      y={hba1cGoal}
                      label={{ value: `Meta: ${hba1cGoal}%`, position: "insideTopRight" }}
                      stroke="hsl(var(--destructive))"
                      strokeDasharray="3 3"
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                No hay suficientes datos de HbA1c para graficar.
              </div>
            )}
          </TabsContent>
          <TabsContent value="pa" className="flex-1 min-h-0 mt-4">
             {paData.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={paData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(date) => format(new Date(date), "dd/MM/yy")}
                     padding={{ left: 20, right: 20 }}
                  />
                  <YAxis domain={['dataMin - 10', 'dataMax + 10']} unit=" mmHg"/>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="systolic"
                    name="Sistólica"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    dot={{ r: 5 }}
                    activeDot={{ r: 8 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="diastolic"
                    name="Diastólica"
                    stroke="hsl(var(--chart-5))"
                    strokeWidth={2}
                    dot={{ r: 5 }}
                    activeDot={{ r: 8 }}
                  />
                  {htaGoal && (
                    <>
                      <ReferenceLine
                        y={htaGoal.pas}
                        label={{ value: `Meta PAS: ${htaGoal.pas}`, position: "insideTopRight" }}
                        stroke="hsl(var(--destructive))"
                        strokeDasharray="3 3"
                      />
                       <ReferenceLine
                        y={htaGoal.pad}
                        label={{ value: `Meta PAD: ${htaGoal.pad}`, position: "insideTopRight" }}
                        stroke="hsl(var(--destructive))"
                        strokeDasharray="3 3"
                      />
                    </>
                  )}
                </LineChart>
              </ResponsiveContainer>
             ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                  No hay suficientes datos de Presión Arterial para graficar.
              </div>
             )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
