"use client";

import * as React from "react";
import { type Encounter } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { HeartPulse, Stethoscope, Beaker, Pill, AlertTriangle } from "lucide-react";

type EncounterTimelineProps = {
  encounters: Encounter[];
};

const formatDateLiteral = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return date.toLocaleDateString('es-CL', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    } catch {
        return dateStr;
    }
};

export function EncounterTimeline({ encounters }: EncounterTimelineProps) {
  if (!encounters || encounters.length === 0) return null;

  return (
    <div className="relative border-l-2 border-primary/20 ml-4 md:ml-6 space-y-8 py-4">
      {encounters.map((enc, idx) => {
        const isHighBP = enc.presionSistolica && enc.presionSistolica > 140;
        const isHighGl = enc.glicemia && enc.glicemia > 130;
        const HasWarning = isHighBP || isHighGl;

        return (
          <div key={enc.id || idx} className="relative pl-6 md:pl-8 group">
            {/* Nodo en la línea */}
            <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-background transition-all duration-300 ${HasWarning ? 'bg-destructive shadow-[0_0_10px_rgba(220,38,38,0.6)] scale-125' : 'bg-primary group-hover:scale-125'}`} />

            <div className="flex flex-col gap-2 bg-card border shadow-sm p-4 rounded-xl hover:shadow-md transition-shadow relative">
                {HasWarning && (
                    <div className="absolute right-4 top-4">
                        <span className="flex h-3 w-3 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                        </span>
                    </div>
                )}
                
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="bg-muted/50 font-black">{formatDateLiteral(enc.fechaAtencion)}</Badge>
                  <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                    <Stethoscope className="h-3 w-3" /> {enc.professional?.type || 'Clínico'}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                   {enc.presionSistolica && (
                       <div className="flex flex-col bg-muted/30 p-2 rounded-lg border border-border/50">
                           <span className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1"><HeartPulse className="h-3 w-3"/> P. Arterial</span>
                           <span className={`text-sm font-black ${isHighBP ? 'text-destructive' : ''}`}>{enc.presionSistolica}/{enc.presionDiastolica}</span>
                       </div>
                   )}
                   {enc.glicemia && (
                       <div className="flex flex-col bg-muted/30 p-2 rounded-lg border border-border/50">
                           <span className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1"><Beaker className="h-3 w-3"/> Glicemia</span>
                           <span className={`text-sm font-black ${isHighGl ? 'text-destructive' : ''}`}>{enc.glicemia} mg/dL</span>
                       </div>
                   )}
                </div>

                {enc.diagnosticos && enc.diagnosticos.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                        {enc.diagnosticos.map((dx, i) => {
                            if (!dx.trim()) return null;
                            return <Badge key={`dx-${i}`} variant="secondary" className="text-[9px] uppercase">{dx}</Badge>
                        })}
                    </div>
                )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
