"use client";

import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { type Patient } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { UserCircle2, Phone, CalendarDays, Activity, ShieldCheck, ShieldAlert, FileText, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { encodeUrlPii } from "@/lib/obfuscator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isPatientBajoControl, hasDiagnostic } from "@/lib/clinical-computations";
import { calculateCVEventRisk } from "@/lib/predictive-analytics";
import { usePatientEncounters } from "@/hooks/use-patients";
import { BrainCircuit } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";


type PatientQuickViewSheetProps = {
  patient: Patient | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

function formatDate(dateString?: string | null): string {
  if (!dateString) return 'N/A';
  const parts = dateString.split('-');
  if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateString;
}

export function PatientQuickViewSheet({ patient, isOpen, onOpenChange }: PatientQuickViewSheetProps) {
  const { encounters } = usePatientEncounters(patient?.id);
  
  if (!patient) return null;

  const isActive = isPatientBajoControl(patient);
  const cvRisk = encounters ? calculateCVEventRisk(patient, encounters) : 0;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md w-full p-0 flex flex-col border-l-primary/20 backdrop-blur-xl bg-background/90">
        <div className="p-6 border-b bg-muted/20 relative overflow-hidden">
            <div className="absolute -right-4 -top-4 opacity-[0.03] pointer-events-none">
                <UserCircle2 className="h-48 w-48" />
            </div>
            
            <SheetHeader className="relative z-10">
                <div className="flex justify-between items-start mb-4">
                    <Badge variant={isActive ? "default" : "secondary"} className={isActive ? "bg-emerald-600" : ""}>
                        {isActive ? 'Paciente Vigente' : 'Inactivo / Excluido'}
                    </Badge>
                </div>
                <SheetTitle className="text-2xl font-black leading-tight">{patient.nombre}</SheetTitle>
                <SheetDescription className="flex flex-col gap-1 mt-2 font-medium">
                    <span className="flex items-center gap-2"><FileText className="h-3 w-3" /> RUT: {patient.rut || patient.id}</span>
                    <span className="flex items-center gap-2"><CalendarDays className="h-3 w-3" /> Edad: {patient.edadAnos || 'N/A'} años</span>
                </SheetDescription>
            </SheetHeader>
        </div>

        <ScrollArea className="flex-1 p-6">
            <div className="space-y-6">
                
                {encounters && encounters.length > 0 && (
                    <div className="p-3 rounded-xl border border-purple-500/20 bg-purple-500/5">
                        <div className="flex items-center gap-2 mb-2">
                            <BrainCircuit className="h-4 w-4 text-purple-600" />
                            <h4 className="font-black text-[10px] uppercase tracking-widest text-purple-600">Alerta Algorítmica</h4>
                        </div>
                        <div className="flex justify-between items-end mb-1">
                            <span className="text-xs font-bold text-muted-foreground">Riesgo ACV / Infarto (12m)</span>
                            <span className={cn("text-lg font-black", cvRisk > 50 ? "text-destructive" : cvRisk > 30 ? "text-amber-500" : "text-emerald-500")}>{cvRisk}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden flex shadow-inner">
                            <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${cvRisk}%` }}
                                transition={{ duration: 1, ease: "easeOut" }}
                                className={cn("h-full", cvRisk > 60 ? "bg-destructive" : cvRisk > 30 ? "bg-amber-500" : "bg-emerald-500")} 
                            />
                        </div>

                    </div>
                )}

                <div>
                    <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
                        <Activity className="h-3.5 w-3.5" /> Estado Clínico Actual
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg border bg-card/50 shadow-sm">
                            <p className="text-[10px] uppercase tracking-tighter text-muted-foreground font-bold">R. Cardiovascular</p>
                            <p className="text-sm font-black mt-1">{patient.riskLevel || 'N/A'}</p>
                        </div>
                        <div className="p-3 rounded-lg border bg-card/50 shadow-sm">
                            <p className="text-[10px] uppercase tracking-tighter text-muted-foreground font-bold">Último Control</p>
                            <p className="text-sm font-black mt-1">{formatDate(patient.lastEncounterDate)}</p>
                        </div>
                    </div>
                </div>

                {patient.comorbidities && patient.comorbidities.length > 0 && (
                    <div>
                        <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-3">Diagnósticos Frecuentes</h4>
                        <div className="flex flex-wrap gap-1.5">
                            {patient.comorbidities.map((dx, i) => (
                                <Badge key={i} variant="outline" className="bg-primary/5 text-[10px] uppercase">
                                    {dx}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}

                <div>
                    <h4 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground mb-3">Compensación por Metabólicas</h4>
                    <div className="space-y-2">
                        {hasDiagnostic(patient, 'hta') && (
                            <div className="flex items-center justify-between p-2 rounded-md border text-sm">
                                <span className="font-bold">HTA</span>
                                {patient.compensationHTA?.status === 'Compensado' ? 
                                    <span className="text-emerald-600 flex items-center gap-1 text-xs font-bold"><ShieldCheck className="h-3 w-3"/> Al día</span> : 
                                    <span className="text-destructive flex items-center gap-1 text-xs font-bold"><ShieldAlert className="h-3 w-3"/> No Meta</span>
                                }
                            </div>
                        )}
                        {hasDiagnostic(patient, 'dm') && (
                            <div className="flex items-center justify-between p-2 rounded-md border text-sm">
                                <span className="font-bold">DM2</span>
                                {patient.compensationDM2?.status === 'Compensado' ? 
                                    <span className="text-emerald-600 flex items-center gap-1 text-xs font-bold"><ShieldCheck className="h-3 w-3"/> Al día</span> : 
                                    <span className="text-destructive flex items-center gap-1 text-xs font-bold"><ShieldAlert className="h-3 w-3"/> No Meta</span>
                                }
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </ScrollArea>

        <div className="p-6 border-t bg-muted/10">
            <Button asChild className="w-full font-black uppercase tracking-widest" size="lg">
                <Link href={`/patients/${encodeUrlPii(patient.id)}`}>
                    Ingresar a Ficha Clínica <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
            </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
