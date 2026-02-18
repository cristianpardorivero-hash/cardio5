
"use client";

import * as React from "react";
import { useFirestore, useUser } from "@/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, parseISO, isBefore, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarIcon, Loader2, AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/lib/types";

type ScheduleDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: any; // VirtualAppointment
};

export function ScheduleDialog({ isOpen, onOpenChange, appointment }: ScheduleDialogProps) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = React.useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = React.useState(false);

  const [date, setDate] = React.useState<Date | undefined>(undefined);
  const [time, setTime] = React.useState("09:00");
  const [status, setStatus] = React.useState<Appointment['status']>("Programada");

  // Fecha de simulación del sistema (Feb 18, 2026)
  const simulationDate = startOfDay(new Date(2026, 1, 18));

  React.useEffect(() => {
    if (appointment && isOpen) {
      // Inicializar con la fecha sugerida o la fecha programada existente
      if (appointment.date) {
        try {
            const parsed = parseISO(appointment.date);
            if (!isNaN(parsed.getTime())) {
                setDate(parsed);
            } else {
                setDate(new Date(2026, 1, 18));
            }
        } catch {
            setDate(new Date(2026, 1, 18));
        }
      } else {
        setDate(new Date(2026, 1, 18)); // Default a la fecha de simulación si no hay dato
      }
      
      if (appointment.time) {
        setTime(appointment.time);
      } else {
        setTime("09:00");
      }
      
      // Lógica de estado inicial
      if (appointment.status === 'Sin Programar' || appointment.status === 'Atrasada') {
          setStatus("Programada");
      } else {
          setStatus(appointment.status);
      }
    }
  }, [appointment, isOpen]);

  const handleSave = async () => {
    if (!firestore || !appointment || !date || !user) return;

    setIsSaving(true);
    try {
      // Usar ID de la DB si existe, o generar uno basado en Paciente-Profesional-Fecha
      const docId = appointment.dbId || `${appointment.patientId}-${appointment.professional.toLowerCase()}-${format(date, 'yyyyMMdd')}`;
      const appRef = doc(firestore, "appointments", docId);
      
      const [hours, minutes] = time.split(':').map(Number);
      const scheduledDateTime = new Date(date);
      scheduledDateTime.setHours(hours, minutes, 0, 0);

      const appData: Partial<Appointment> = {
        id: appRef.id,
        patientId: appointment.patientId,
        patientName: appointment.patientName,
        patientRut: appointment.patientRut,
        professional: appointment.professional,
        scheduledDate: scheduledDateTime,
        status: status,
        updatedAt: serverTimestamp(),
      };

      if (!appointment.isReal) {
          appData.createdAt = serverTimestamp();
      }

      await setDoc(appRef, appData, { merge: true });

      toast({
        title: "Cita Programada",
        description: `Se ha coordinado el control de ${appointment.professional} para ${appointment.patientName} el día ${format(date, 'PPP', { locale: es })} a las ${time} hrs.`,
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al guardar",
        description: error.message || "No se pudo actualizar la cita clínica.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const isSelectedDateOverdue = date && isBefore(startOfDay(date), simulationDate);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            Programar Control Clínico
          </DialogTitle>
          <DialogDescription>
            Defina la fecha y hora de la próxima atención de <strong>{appointment?.professional}</strong> para asegurar la continuidad del PSCV.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="bg-muted/30 p-4 rounded-lg border border-dashed space-y-1">
            <Label className="text-[10px] uppercase text-muted-foreground font-bold">Paciente</Label>
            <p className="font-bold text-sm">{appointment?.patientName}</p>
            <p className="text-xs text-muted-foreground">RUT: {appointment?.patientRut}</p>
          </div>

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="date" className="flex items-center gap-2">
                Fecha de la Cita
              </Label>
              <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="date-picker"
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal h-11",
                      !date && "text-muted-foreground",
                      isSelectedDateOverdue && "border-amber-500 text-amber-700 bg-amber-50"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP", { locale: es }) : <span>Seleccionar fecha...</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(newDate) => {
                        setDate(newDate);
                        setIsCalendarOpen(false);
                    }}
                    initialFocus
                    locale={es}
                  />
                </PopoverContent>
              </Popover>
              {isSelectedDateOverdue && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-600 font-bold bg-amber-50 p-2 rounded border border-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5" /> 
                      ATENCIÓN: La fecha seleccionada ya ha pasado (será marcada como Atrasada).
                  </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="time" className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5" /> Hora
                  </Label>
                  <Input 
                    id="time" 
                    type="time" 
                    value={time} 
                    className="h-11"
                    onChange={(e) => setTime(e.target.value)} 
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="status">Estado Actual</Label>
                  <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                    <SelectTrigger id="status" className="h-11">
                      <SelectValue placeholder="Estado..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Programada">Programada</SelectItem>
                      <SelectItem value="Confirmada">Confirmada</SelectItem>
                      <SelectItem value="Realizada">Realizada</SelectItem>
                      <SelectItem value="Cancelada">Cancelada</SelectItem>
                      <SelectItem value="Reprogramada">Reprogramada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !date} className="min-w-[140px]">
            {isSaving ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Guardando...
                </>
            ) : (
                isSelectedDateOverdue ? "Guardar Atrasada" : "Confirmar Agenda"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
