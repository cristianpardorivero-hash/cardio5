
'use client';

import type { Patient, Encounter, ClinicalRules, Appointment, StaffType } from './types';
import { add, differenceInMonths, isAfter, startOfDay } from 'date-fns';

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
 * Implementa la lógica exacta del PSCV: inmune a acentos, paréntesis y variaciones.
 */
function normalizeStaffType(raw: string): StaffType {
  if (!raw) return null;
  // Eliminamos acentos y normalizamos a mayúsculas para una comparación robusta
  const s = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  
  if (s.includes("MEDICO")) return "MEDICO";
  if (s.includes("ENFERMER")) return "ENFERMERA"; // Captura "ENFERMERA", "ENFERMERA (O)", "ENFERMERO"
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

  // Ordenamos por fecha descendente para obtener lo más reciente primero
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
 * BAJO: 12m (Medico + Nutri)
 * MODERADO: 6m (Alterna Medico / Enfermera)
 * ALTO: 3m (Alterna Medico / Enfermera)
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

  // Si no hay atenciones base registradas, retornamos nulos
  if (!fechaUltima || !tipoUltimo) {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const baseDate = new Date(fechaUltima);
  let nextMedico: string | null = null;
  let nextEnfermera: string | null = null;
  let nextNutricionista: string | null = null;

  // Normalizamos riesgo para comparación
  const r = (risk || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // 2) Cálculo según Riesgo y Alternancia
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
  
  // Usamos la fecha del sistema para la evaluación (Simulación Feb 2026)
  const now = startOfDay(new Date(2026, 1, 18)); 

  // 1. Riesgo Cardiovascular: Buscamos el último riesgo válido en el historial
  const lastValidRiskEncounter = sortedEncounters.find(e => {
    if (!e.riesgoCardiovascular) return false;
    const r = e.riesgoCardiovascular.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    return r.includes('ALTO') || r.includes('MODERADO') || r.includes('BAJO');
  });
  
  if (lastValidRiskEncounter?.riesgoCardiovascular) {
    const r = lastValidRiskEncounter.riesgoCardiovascular.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    if (r.includes('ALTO')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('MODERADO')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('BAJO')) newPatientData.riskLevel = 'Bajo';
    else newPatientData.riskLevel = 'Desconocido';
  } else {
    newPatientData.riskLevel = patient.riskLevel || 'Desconocido';
  }

  // 2. Compensaciones (Considerando vigencia de 12 meses respecto a FEB 2026)
  // PA
  const lastPAEncounter = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPAEncounter && lastPAEncounter.presionSistolica != null && lastPAEncounter.presionDiastolica != null) {
    const { presionSistolica: pas, presionDiastolica: pad, fechaAtencion } = lastPAEncounter;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    const examDate = startOfDay(new Date(fechaAtencion));
    const isExpired = isAfter(now, add(examDate, { months: 12 }));

    if (isExpired) {
      newPatientData.compensationHTA = { status: 'Sin Datos', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    } else {
      const isCompensated = pas < meta.pas && pad < meta.pad;
      newPatientData.compensationHTA = { status: isCompensated ? 'Compensado' : 'No Compensado', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    }
  }

  // DIABETES
  const lastHba1cEncounter = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1cEncounter && lastHba1cEncounter.resultadoHemoglobinaGlicosilada != null) {
    const { resultadoHemoglobinaGlicosilada: hba1c, fechaAtencion } = lastHba1cEncounter;
    const metaValue = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    const examDate = startOfDay(new Date(fechaAtencion));
    const isExpired = isAfter(now, add(examDate, { months: 12 }));

    if (isExpired) {
        newPatientData.compensationDM2 = { status: 'Sin Datos', value: hba1c, goal: `<${metaValue}%`, date: fechaAtencion };
    } else {
        const isCompensated = hba1c < metaValue;
        newPatientData.compensationDM2 = { status: isCompensated ? 'Compensado' : 'No Compensado', value: hba1c, goal: `<${metaValue}%`, date: fechaAtencion };
    }
  }

  // 3. LÓGICA DE PRÓXIMOS CONTROLES PSCV (Alternancia)
  if (newPatientData.status !== 'Inactivo' && newPatientData.riskLevel !== 'Desconocido') {
    const dates = getLatestDates(encounters);
    const nextControls = computeNextControls(newPatientData.riskLevel, dates);
    
    newPatientData.nextControls = {
        ...nextControls,
        updatedAt: new Date().toISOString()
    } as any;
  }
  
  return { updatedPatient: newPatientData };
}
