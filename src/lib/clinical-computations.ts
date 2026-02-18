'use client';

import type { Patient, Encounter, ClinicalRules, StaffType } from './types';
import { add, isAfter, startOfDay } from 'date-fns';

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
 * Maneja formatos como "ENFERMERA (O)", "MÉDICO", etc.
 */
function normalizeStaffType(raw: string): StaffType {
  if (!raw) return null;
  const s = raw.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
  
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
    ultimaCualquiera: null as string | null,
  };

  const sorted = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());

  if (sorted.length > 0) {
    latest.ultimaCualquiera = sorted[0].fechaAtencion;
  }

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
 * Implementación del algoritmo de alternancia PSCV.
 * Si no hay historial, se asume que el primer control debe ser con Médico.
 */
function computeNextControls(risk: string | null, dates: ReturnType<typeof getLatestDates>) {
  const { ultimaMedico, ultimaEnfermera, ultimaCualquiera } = dates;

  let fechaUltima: string | null = null;
  let tipoUltimo: "MEDICO" | "ENFERMERA" | null = null;

  // Determinar la última atención relevante para alternancia (médico/enfermera)
  if (ultimaMedico && !ultimaEnfermera) {
    fechaUltima = ultimaMedico;
    tipoUltimo = "MEDICO";
  } else if (!ultimaMedico && ultimaEnfermera) {
    fechaUltima = ultimaEnfermera;
    tipoUltimo = "ENFERMERA";
  } else if (ultimaMedico && ultimaEnfermera) {
    if (new Date(ultimaMedico).getTime() >= new Date(ultimaEnfermera).getTime()) {
      fechaUltima = ultimaMedico;
      tipoUltimo = "MEDICO";
    } else {
      fechaUltima = ultimaEnfermera;
      tipoUltimo = "ENFERMERA";
    }
  }

  // FALLBACK: Si no hay médico ni enfermera, pero hay otra atención (ej. nutricionista)
  // o simplemente hay un riesgo definido, usamos la última fecha conocida o hoy como base
  // y pretendemos que el último fue ENFERMERA para que el próximo sea MÉDICO.
  if (!fechaUltima && (ultimaCualquiera || risk)) {
      fechaUltima = ultimaCualquiera || new Date(2026, 1, 18).toISOString().split('T')[0];
      tipoUltimo = "ENFERMERA"; 
  }

  if (!fechaUltima || !tipoUltimo || !risk || risk === 'Desconocido') {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const baseDate = new Date(fechaUltima);
  let nextMedico: string | null = null;
  let nextEnfermera: string | null = null;
  let nextNutricionista: string | null = null;

  const r = risk.toUpperCase();

  if (r === "BAJO") {
    const fechaProx = add(baseDate, { months: 12 }).toISOString().split('T')[0];
    nextMedico = fechaProx;
    nextNutricionista = fechaProx;
    nextEnfermera = null;
  } else if (r === "MODERADO" || r === "ALTO") {
    const months = r === "MODERADO" ? 6 : 3;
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
    .filter(e => e[key] !== null && e[key] !== undefined && String(e[key]).trim() !== '')
    .sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
}

export function computeClinicalStatus(
    patient: Patient, 
    encounters: Encounter[], 
    rules: ClinicalRules
): { updatedPatient: Patient } {

  const edad = patient.edadAnos ?? 0;
  const newPatientData = { ...patient };
  
  // Fecha de simulación del sistema
  const simulationDate = startOfDay(new Date(2026, 1, 18)); 

  // 1. Riesgo Cardiovascular
  const sortedByDate = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const lastRiskEntry = sortedByDate.find(e => e.riesgoCardiovascular && e.riesgoCardiovascular !== 'Desconocido');
  
  if (lastRiskEntry?.riesgoCardiovascular) {
    const r = lastRiskEntry.riesgoCardiovascular.toUpperCase();
    if (r.includes('ALTO')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('MODERADO') || r.includes('MEDIO')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('BAJO')) newPatientData.riskLevel = 'Bajo';
  }

  // 2. Compensación (Vigencia de 12 meses)
  const isVigente = (dateStr: string) => {
    const examDate = startOfDay(new Date(dateStr));
    const expiryDate = add(examDate, { months: 12 });
    return !isAfter(simulationDate, expiryDate);
  };

  // Diabetes
  const lastHba1c = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1c && lastHba1c.resultadoHemoglobinaGlicosilada != null) {
    const val = lastHba1c.resultadoHemoglobinaGlicosilada;
    const meta = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    const vigente = isVigente(lastHba1c.fechaAtencion);
    
    newPatientData.compensationDM2 = { 
        status: !vigente ? 'Sin Datos' : (val < meta ? 'Compensado' : 'No Compensado'), 
        value: val, 
        goal: `<${meta}%`, 
        date: lastHba1c.fechaAtencion 
    };
  }

  // Presión Arterial
  const lastPA = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPA && lastPA.presionSistolica != null && lastPA.presionDiastolica != null) {
    const pas = lastPA.presionSistolica;
    const pad = lastPA.presionDiastolica;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    const vigente = isVigente(lastPA.fechaAtencion);
    
    newPatientData.compensationHTA = { 
        status: !vigente ? 'Sin Datos' : (pas < meta.pas && pad < meta.pad ? 'Compensado' : 'No Compensado'), 
        value: pas, 
        value2: pad, 
        goal: `<${meta.pas}/${meta.pad}`, 
        date: lastPA.fechaAtencion 
    };
  }

  // 3. Próximos Controles (Alternancia)
  if (newPatientData.status !== 'Inactivo') {
    const dates = getLatestDates(encounters);
    
    // Si la importación es parcial, intentamos usar lo que ya sabíamos del paciente
    if (!dates.ultimaMedico && patient.nextControls?.basedOn?.lastType === 'MEDICO') {
        dates.ultimaMedico = patient.nextControls.basedOn.lastDate;
    }
    if (!dates.ultimaEnfermera && patient.nextControls?.basedOn?.lastType === 'ENFERMERA') {
        dates.ultimaEnfermera = patient.nextControls.basedOn.lastDate;
    }

    const nextControls = computeNextControls(newPatientData.riskLevel || 'Desconocido', dates);
    newPatientData.nextControls = { ...nextControls, updatedAt: new Date().toISOString() } as any;
  }
  
  return { updatedPatient: newPatientData };
}