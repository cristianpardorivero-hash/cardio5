'use client';

import type { Patient, Encounter, ClinicalRules, Appointment, StaffType } from './types';
import { add, differenceInMonths, isAfter, startOfDay } from 'date-fns';

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
 * Ahora es inmune a acentos y variaciones de mayúsculas.
 */
function normalizeStaffType(raw: string): StaffType {
  if (!raw) return null;
  // Eliminamos acentos y normalizamos a mayúsculas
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

  // Ordenamos por fecha descendente para asegurar que tomamos la más reciente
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
 * Implementación exacta del algoritmo de cálculo de próximos controles PSCV.
 */
function computeNextControls(risk: string | null, dates: ReturnType<typeof getLatestDates>) {
  const { ultimaMedico, ultimaEnfermera } = dates;

  // 1) Definir fechaUltima (médico vs enfermera)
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

  // Si no hay atenciones base, retornamos vacío
  if (!fechaUltima || !tipoUltimo) {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const baseDate = new Date(fechaUltima);
  let nextMedico: string | null = null;
  let nextEnfermera: string | null = null;
  let nextNutricionista: string | null = null;

  // 2) Cálculo según Riesgo
  if (risk === "Bajo") {
    const fechaProx = add(baseDate, { months: 12 }).toISOString().split('T')[0];
    nextMedico = fechaProx;
    nextNutricionista = fechaProx;
    nextEnfermera = null;
  } else if (risk === "Moderado" || risk === "Alto") {
    const months = risk === "Moderado" ? 6 : 3;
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
): { updatedPatient: Patient, nextAppointment?: Appointment } {

  const edad = patient.edadAnos ?? 0;
  const newPatientData = { ...patient };
  
  const sortedEncounters = [...encounters].sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const lastEncounter = sortedEncounters[0];

  // Fecha de referencia: Priorizamos la fecha de los datos si es de simulación (2026)
  let now = startOfDay(new Date());
  if (lastEncounter && isAfter(new Date(lastEncounter.fechaAtencion), now)) {
    now = startOfDay(new Date(lastEncounter.fechaAtencion));
  }

  // Actualización de estado Activo/Inactivo automático (12 meses sin atención)
  if (lastEncounter) {
    const monthsSinceLastEncounter = Math.abs(differenceInMonths(now, new Date(lastEncounter.fechaAtcounter.fechaAtencion)));
    if (monthsSinceLastEncounter >= 12 && patient.status !== 'Inactivo') {
      newPatientData.status = 'Inactivo';
    } else if (monthsSinceLastEncounter < 12 && patient.status === 'Inactivo') {
      newPatientData.status = 'Activo';
    }
  }

  // 1. Riesgo Cardiovascular: Normalizado e inmune a acentos
  const lastValidRiskEncounter = sortedEncounters.find(e => {
    if (!e.riesgoCardiovascular) return false;
    const r = e.riesgoCardiovascular.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return r.includes('alto') || r.includes('moderado') || r.includes('bajo');
  });
  
  if (lastValidRiskEncounter?.riesgoCardiovascular) {
    const r = lastValidRiskEncounter.riesgoCardiovascular.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (r.includes('alto')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('moderado')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('bajo')) newPatientData.riskLevel = 'Bajo';
    else newPatientData.riskLevel = 'Desconocido';
  } else {
    newPatientData.riskLevel = patient.riskLevel || 'Desconocido';
  }

  // 2. Compensaciones (Considerando vigencia de 12 meses respecto a 'now')
  const lastPAEncounter = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPAEncounter && lastPAEncounter.presionSistolica != null && lastPAEncounter.presionDiastolica != null) {
    const { presionSistolica: pas, presionDiastolica: pad, fechaAtencion } = lastPAEncounter;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    
    const examDate = startOfDay(new Date(fechaAtencion));
    const monthsDiff = Math.abs(differenceInMonths(now, examDate));

    if (monthsDiff >= 12) {
      newPatientData.compensationHTA = { status: 'Sin Datos', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    } else {
      const isCompensated = pas < meta.pas && pad < meta.pad;
      newPatientData.compensationHTA = { status: isCompensated ? 'Compensado' : 'No Compensado', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    }
  }

  const lastHba1cEncounter = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1cEncounter && lastHba1cEncounter.resultadoHemoglobinaGlicosilada != null) {
    const { resultadoHemoglobinaGlicosilada: hba1c, fechaAtencion } = lastHba1cEncounter;
    const metaValue = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    
    const examDate = startOfDay(new Date(fechaAtencion));
    const monthsDiff = Math.abs(differenceInMonths(now, examDate));

    if (monthsDiff >= 12) {
        newPatientData.compensationDM2 = { status: 'Sin Datos', value: hba1c, goal: `<${metaValue}%`, date: fechaAtencion };
    } else {
        const isCompensated = hba1c < metaValue;
        newPatientData.compensationDM2 = { status: isCompensated ? 'Compensado' : 'No Compensado', value: hba1c, goal: `<${metaValue}%`, date: fechaAtencion };
    }
  }

  // 3. LOGICA DE PRÓXIMOS CONTROLES PSCV
  if (newPatientData.status === 'Activo' && newPatientData.riskLevel !== 'Desconocido') {
    const dates = getLatestDates(encounters);
    const nextControls = computeNextControls(newPatientData.riskLevel, dates);
    
    newPatientData.nextControls = {
        ...nextControls,
        updatedAt: new Date().toISOString()
    };
    
    // Identificamos la cita más próxima para el dashboard general
    const nextDates = [
        { d: nextControls.medico, p: 'Médico' },
        { d: nextControls.enfermera, p: 'Enfermera' },
        { d: nextControls.nutricionista, p: 'Nutricionista' }
    ].filter(x => x.d !== null)
     .sort((a,b) => new Date(a.d!).getTime() - new Date(b.d!).getTime());
    
    if (nextDates.length > 0) {
        newPatientData.nextAppointment = {
            professional: nextDates[0].p,
            date: nextDates[0].d,
            status: 'Programada'
        };
    }
  } else {
    newPatientData.nextControls = undefined;
    newPatientData.nextAppointment = undefined;
  }
  
  return { updatedPatient: newPatientData };
}