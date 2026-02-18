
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
import { CalendarIcon, Loader2, AlertTriangle } from "lucide-react";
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

  const [date, setDate] = React.useState<Date | undefined>(undefined);
  const [time, setTime] = React.useState("09:00");
  const [status, setStatus] = React.useState<Appointment['status']>("Programada");

  // Fecha de simulación del sistema
  const simulationDate = startOfDay(new Date(2026, 1, 18));

  React.useEffect(() => {
    if (appointment && isOpen) {
      if (appointment.date) {
        setDate(parseISO(appointment.date));
      }
      if (appointment.time) {
        setTime(appointment.time);
      }
      
      // Si ya es una cita real, mantenemos su estado o la marcamos como programada si era virtual
      if (appointment.status !== 'Sin Programar' && appointment.status !== 'Atrasada') {
          setStatus(appointment.status);
      } else {
          setStatus("Programada");
      }
    }
  }, [appointment, isOpen]);

  const handleSave = async () => {
    if (!firestore || !appointment || !date || !user) return;

    setIsSaving(true);
    try {
      // ID determinístico para evitar duplicados de sugerencias del mismo profesional/paciente/fecha
      const docId = appointment.dbId || `${appointment.patientId}-${appointment.professional.toLowerCase()}-${appointment.date.replace(/-/g, '')}`;
      const appRef = doc(firestore, "appointments", docId);
      
      const [hours, minutes] = time.split(':').map(Number);
      const scheduledDateTime = new Date(date);
      scheduledDateTime.setHours(hours, minutes, 0, 0);

      // Si la fecha elegida sigue siendo en el pasado, el sistema la detectará como atrasada en el listado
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
        title: "Agenda Actualizada",
        description: `Se ha guardado la cita para ${appointment.patientName} como ${status}.`,
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al guardar",
        description: error.message || "No se pudo actualizar la cita.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const isSelectedDateOverdue = date && isBefore(startOfDay(date), simulationDate);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Gestionar Cita {appointment?.status === 'Atrasada' && "Atrasada"}</DialogTitle>
          <DialogDescription>
            Actualiza la programación para el control de {appointment?.professional}. 
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label>Paciente</Label>
            <div className="p-2 border rounded-md bg-muted/30 font-medium">
              {appointment?.patientName} <span className="text-xs text-muted-foreground">(RUT: {appointment?.patientRut})</span>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="date">Nueva Fecha de Cita</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground",
                    isSelectedDateOverdue && "border-destructive text-destructive"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP", { locale: es }) : <span>Seleccionar fecha</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  initialFocus
                  locale={es}
                />
              </PopoverContent>
            </Popover>
            {isSelectedDateOverdue && (
                <div className="flex items-center gap-1.5 text-[10px] text-destructive font-bold uppercase">
                    <AlertTriangle className="h-3 w-3" /> La fecha seleccionada ya ha pasado
                </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="time">Hora</Label>
                <Input 
                  id="time" 
                  type="time" 
                  value={time} 
                  onChange={(e) => setTime(e.target.value)} 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="status">Estado</Label>
                <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                  <SelectTrigger id="status">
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

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !date}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSelectedDateOverdue ? "Guardar como Atrasada" : "Confirmar Agenda"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
