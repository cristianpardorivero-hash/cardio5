
"use client";

import type { Encounter } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Heart, Weight, Ruler, BarChart3, Droplets, TestTube2, TestTube, 
    Thermometer, Beaker, Filter, Scaling, Stethoscope, Pill, Activity, Footprints, Syringe
} from "lucide-react";
import { motion } from "framer-motion";

type EncounterCardProps = {
  encounter: Encounter;
  index?: number;
};

function InfoItem({
  icon: Icon,
  label,
  value,
  unit,
}: {
  icon: React.ElementType;
  label: string;
  value?: string | number | null;
  unit?: string;
}) {
  const displayValue = value ?? 'N/A';

  if (displayValue === 'N/A' || displayValue === '') {
    return null;
  }
  
  return (
    <div className="flex items-start gap-3">
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">
          {displayValue} {unit ?? ''}
        </p>
      </div>
    </div>
  );
}

const formatDateLiteral = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return date.toLocaleDateString('es-CL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return dateStr;
    }
};

export function EncounterCard({ encounter, index = 0 }: EncounterCardProps) {
  
  return (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: index * 0.1, type: "spring", stiffness: 100 }}
        whileHover={{ y: -5, transition: { duration: 0.2 } }}
    >
      <Card className="hover:shadow-2xl transition-all duration-300 border-primary/10 shadow-md">
        <CardHeader>
        <CardTitle className="text-base flex justify-between items-center">
            <span>Atención del {formatDateLiteral(encounter.fechaAtencion)}</span>
            {encounter.riesgoCardiovascular && encounter.riesgoCardiovascular !== 'Desconocido' && (
                <Badge variant="outline" className="font-bold border-primary/20">{encounter.riesgoCardiovascular}</Badge>
            )}
        </CardTitle>
        <CardDescription className="flex items-center gap-2 !mt-2 text-xs">
            <Stethoscope className="h-3 w-3 text-primary"/> 
            <span>{encounter.professional?.name || 'Profesional no registrado'} ({encounter.professional?.type || 'N/A'})</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
            <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-4 border-b pb-1">Métricas Vitales e Índices Biofísicos</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InfoItem icon={Weight} label="Peso" value={encounter.pesoKg} unit="kg" />
                <InfoItem icon={Ruler} label="Talla" value={encounter.tallaCm} unit="cm" />
                <InfoItem icon={BarChart3} label="IMC" value={encounter.imc?.toFixed(1)} />
                <InfoItem icon={Ruler} label="Circ. Cintura" value={(encounter as any).circunferenciaCintura} unit="cm" />
                <InfoItem icon={Heart} label="Presión Arterial" value={encounter.presionSistolica && encounter.presionDiastolica ? `${encounter.presionSistolica}/${encounter.presionDiastolica}` : undefined} unit="mmHg" />
                <InfoItem icon={Thermometer} label="Glicemia" value={encounter.glicemia} unit="mg/dL" />
                <InfoItem icon={Activity} label="Est. Nutricional" value={(encounter as any).estadoNutricional} />
                <InfoItem icon={Activity} label="Sedentarismo" value={(encounter as any).sedentarismo} />
            </div>
        </div>

        <div>
            <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-4 border-b pb-1">Resultados de Laboratorio</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InfoItem icon={TestTube} label="Colesterol Total" value={encounter.colesterolTotal} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol HDL" value={encounter.colesterolHDL} unit="mg/dL" />
                <InfoItem icon={TestTube2} label="Colesterol LDL" value={encounter.colesterolLDL} unit="mg/dL" />
                <InfoItem icon={Droplets} label="Triglicéridos" value={encounter.trigliceridos} unit="mg/dL" />
                <InfoItem icon={Beaker} label="Hb Glicosilada" value={encounter.resultadoHemoglobinaGlicosilada?.toFixed(1)} unit="%" />
                <InfoItem icon={Filter} label="VFG" value={encounter.velocidadFiltracionGlomerular} unit="ml/min/1.73m²" />
                <InfoItem icon={Scaling} label="RAC" value={encounter.razonAlbuminaCreatinina} unit="mg/g" />
            </div>
        </div>
        
        {encounter.medications && encounter.medications.length > 0 && (
            <div>
                 <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-4 border-b pb-1">Tratamiento Farmacológico Indicado</h4>
                 <div className="flex flex-wrap gap-2">
                    {encounter.medications.map((med, index) => (
                        <Badge key={`med-${index}`} variant="outline" className="font-bold border-primary/20 bg-primary/5 text-primary text-[10px] uppercase">
                            <Pill className="mr-1.5 h-3 w-3" />
                            {med}
                        </Badge>
                    ))}
                 </div>
            </div>
        )}

        {(() => {
            const allDiagnoses = encounter.diagnosticos || [];
            const proceduresList = [
                'Onicectomía', 'Asepsia', 'Fomentación', 'Desbastado', 'Resecado', 'Querotósico', 
                'Despiculización', 'Helotomía', 'Hemisectomía', 'Pulido', 'Masaje', 'Onicotomía',
                'Curación', 'Muestras', 'Lavado', 'Sutura', 
                'Espirometría', 'Electrocardiograma'
            ];
            
            const isProcedure = (text: string) => proceduresList.some(p => text.toLowerCase().includes(p.toLowerCase()));
            
            const procedures = allDiagnoses.filter(d => isProcedure(d));
            const pureDiagnoses = allDiagnoses.filter(d => !isProcedure(d));
            
            return (
                <>
                    {encounter.footEvaluation && (
                        <div>
                             <h4 className="font-black text-[10px] uppercase tracking-widest text-orange-600 mb-3 border-b border-orange-100 pb-1 flex items-center gap-1.5">
                                 <Footprints className="h-3 w-3" /> Evaluación Pie Diabético
                             </h4>
                             <div className="flex items-center gap-3 p-3 bg-orange-50/50 border border-orange-200 rounded-xl shadow-sm">
                                 <span className="font-black text-sm text-orange-700">{encounter.footEvaluation}</span>
                             </div>
                        </div>
                    )}

                    {procedures.length > 0 && (
                        <div>
                             <h4 className="font-black text-[10px] uppercase tracking-widest text-teal-600 mb-3 border-b border-teal-100 pb-1 flex items-center gap-1.5">
                                 <Syringe className="h-3 w-3" /> Prestaciones Realizadas
                             </h4>
                             <div className="flex flex-wrap gap-2">
                                {procedures.map((proc, index) => {
                                    const cleanProc = String(proc || "").trim();
                                    if (!cleanProc) return null;
                                    return (
                                        <Badge key={`proc-${cleanProc}-${index}`} variant="outline" className="font-bold border-teal-300 bg-teal-50 text-teal-700 text-[9px] uppercase shadow-sm">
                                            {cleanProc}
                                        </Badge>
                                    );
                                })}
                             </div>
                        </div>
                    )}

                    {pureDiagnoses.length > 0 && (
                        <div>
                             <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-4 border-b pb-1">Diagnósticos (CIE-10 / Agrupados)</h4>
                             <div className="flex flex-wrap gap-2">
                                {pureDiagnoses.map((dx, index) => {
                                    const cleanDx = String(dx || "").trim();
                                    if (!cleanDx) return null;
                                    return <Badge key={`dx-${cleanDx}-${index}`} variant="secondary" className="font-medium text-[10px]">{cleanDx}</Badge>;
                                })}
                             </div>
                        </div>
                    )}
                </>
            );
        })()}

      </CardContent>
    </Card>
    </motion.div>
  );
}
