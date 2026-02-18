
'use client';

import type { Patient, Encounter, ClinicalRules, Appointment, StaffType } from './types';
import { add, isAfter, startOfDay, differenceInDays } from 'date-fns';

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
 * Implementa la lógica exacta del PSCV chileno.
 */
function normalizeStaffType(raw: string): StaffType {
  if (!raw) return null;
  const s = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  
  if (s.includes("MEDICO")) return "MEDICO";
  if (s.includes("ENFERMER")) return "ENFERMERA";
  if (s.includes("NUTRICION")) return "NUTRICIONISTA";
  return null;
}

/**
 * Obtiene las últimas fechas de atención por cada tipo de profesional.
 */
function getLatestDates(encounters: Encounter[]) {
  const latest = {
    ultimaMedico: null as string | null,
    ultimaEnfermera: null as string | null,
    ultimaNutricionista: null as string | null,
  };

  const sorted = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());

  sorted.forEach(e => {
    const type = normalizeStaffType(e.professional?.type || "");
    if (!type) return;

    if (type === "MEDICO" && !latest.ultimaMedico) {
      latest.ultimaMedico = e.fechaAtencion;
    }
    if (type === "ENFERMERA" && !latest.ultimaEnfermera) {
      latest.ultimaEnfermera = e.fechaAtencion;
    }
    if (type === "NUTRICIONISTA" && !latest.ultimaNutricionista) {
      latest.ultimaNutricionista = e.fechaAtencion;
    }
  });

  return latest;
}

/**
 * Implementación exacta del algoritmo de alternancia PSCV.
 */
function computeNextControls(risk: string | null, dates: ReturnType<typeof getLatestDates>) {
  const { ultimaMedico, ultimaEnfermera } = dates;

  let fechaUltima: string | null = null;
  let tipoUltimo: "MEDICO" | "ENFERMERA" | null = null;

  if (ultimaMedico && !ultimaEnfermera) {
    fechaUltima = ultimaMedico;
    tipoUltimo = "MEDICO";
  } else if (!ultimaMedico && ultimaEnfermera) {
    fechaUltima = ultimaEnfermera;
    tipoUltimo = "ENFERMERA";
  } else if (ultimaMedico && ultimaEnfermera) {
    if (isAfter(new Date(ultimaMedico), new Date(ultimaEnfermera))) {
      fechaUltima = ultimaMedico;
      tipoUltimo = "MEDICO";
    } else {
      fechaUltima = ultimaEnfermera;
      tipoUltimo = "ENFERMERA";
    }
  }

  if (!fechaUltima || !tipoUltimo) {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const baseDate = new Date(fechaUltima);
  let nextMedico: string | null = null;
  let nextEnfermera: string | null = null;
  let nextNutricionista: string | null = null;

  const r = (risk || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  if (r.includes("BAJO")) {
    const fechaProx = add(baseDate, { months: 12 }).toISOString().split('T')[0];
    nextMedico = fechaProx;
    nextNutricionista = fechaProx;
    nextEnfermera = null;
  } else if (r.includes("MODERADO") || r.includes("MEDIO") || r.includes("ALTO")) {
    const months = (r.includes("MODERADO") || r.includes("MEDIO")) ? 6 : 3;
    const fechaProx = add(baseDate, { months }).toISOString().split('T')[0];

    if (tipoUltimo === "ENFERMERA") {
      nextMedico = fechaProx;
      nextNutricionista = fechaProx;
      nextEnfermera = null;
    } else if (tipoUltimo === "MEDICO") {
      nextEnfermera = fechaProx;
      nextMedico = null;
      nextNutricionista = null;
    }
  }

  return {
    medico: nextMedico,
    enfermera: nextEnfermera,
    nutricionista: nextNutricionista,
    basedOn: {
      lastDate: fechaUltima,
      lastType: tipoUltimo
    }
  };
}

function getLatestEncounterWithValue<K extends keyof Encounter>(
  encounters: Encounter[],
  key: K
): Encounter | undefined {
  return [...encounters]
    .filter(e => e[key] !== null && e[key] !== undefined && e[key] !== '')
    .sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
}

export function computeClinicalStatus(
    patient: Patient, 
    encounters: Encounter[], 
    rules: ClinicalRules
): { updatedPatient: Patient } {

  const edad = patient.edadAnos ?? 0;
  const newPatientData = { ...patient };
  
  // Fecha de simulación: 18 de febrero de 2026
  const simulationDate = startOfDay(new Date(2026, 1, 18)); 

  // 1. Riesgo Cardiovascular (Estandarización)
  const sortedByDate = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const lastRisk = sortedByDate.find(e => e.riesgoCardiovascular)?.riesgoCardiovascular;
  
  if (lastRisk) {
    const r = lastRisk.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (r.includes('ALTO')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('MODERADO') || r.includes('MEDIO')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('BAJO')) newPatientData.riskLevel = 'Bajo';
    else newPatientData.riskLevel = 'Desconocido';
  }

  // 2. Compensación con vigencia de 12 meses
  const checkCompensation = (val: number, meta: number, date: string) => {
    const examDate = startOfDay(new Date(date));
    const expiryDate = add(examDate, { months: 12 });
    const isVigente = !isAfter(simulationDate, expiryDate);
    
    if (!isVigente) return { status: 'Sin Datos' as const, isVencido: true };
    return { status: val < meta ? 'Compensado' as const : 'No Compensado' as const, isVencido: false };
  };

  // Diabetes
  const lastHba1c = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1c && lastHba1c.resultadoHemoglobinaGlicosilada != null) {
    const val = lastHba1c.resultadoHemoglobinaGlicosilada;
    const meta = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    const { status } = checkCompensation(val, meta, lastHba1c.fechaAtencion);
    newPatientData.compensationDM2 = { status, value: val, goal: `<${meta}%`, date: lastHba1c.fechaAtencion };
  }

  // P.A.
  const lastPA = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPA && lastPA.presionSistolica != null && lastPA.presionDiastolica != null) {
    const pas = lastPA.presionSistolica;
    const pad = lastPA.presionDiastolica;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    
    const examDate = startOfDay(new Date(lastPA.fechaAtencion));
    const isVigente = !isAfter(simulationDate, add(examDate, { months: 12 }));
    
    if (!isVigente) {
      newPatientData.compensationHTA = { status: 'Sin Datos', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: lastPA.fechaAtencion };
    } else {
      const comp = pas < meta.pas && pad < meta.pad;
      newPatientData.compensationHTA = { status: comp ? 'Compensado' : 'No Compensado', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: lastPA.fechaAtencion };
    }
  }

  // 3. Próximos Controles (Alternancia)
  if (newPatientData.status !== 'Inactivo' && newPatientData.riskLevel !== 'Desconocido') {
    const dates = getLatestDates(encounters);
    const nextControls = computeNextControls(newPatientData.riskLevel, dates);
    newPatientData.nextControls = { ...nextControls, updatedAt: new Date().toISOString() } as any;
  }
  
  return { updatedPatient: newPatientData };
}
