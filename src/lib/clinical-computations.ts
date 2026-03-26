'use client';

import type { Patient, Encounter, ClinicalRules, StaffType } from './types';
import { add, isAfter, startOfDay, differenceInDays, isBefore, subMonths } from 'date-fns';

/**
 * FECHA DE CORTE DEL SISTEMA: 18 de Febrero de 2026
 * Se usa como referencia para calcular vigencias de 12 meses.
 */
export const SIMULATION_DATE = startOfDay(new Date(2026, 1, 18));

/**
 * Normaliza strings para comparaciones seguras (sin acentos, minúsculas).
 */
export const normalize = (s: string): string => 
  String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");

/**
 * Determina si un paciente tiene un diagnóstico específico basado en palabras clave y abreviaturas.
 * Incluye variantes comunes en Chile (HTA, DM2, DLP).
 */
export function hasDiagnostic(patient: Patient, type: 'hta' | 'dm' | 'dlp' | 'ob' | 'smoke' | 'iam' | 'acv' | 'erc' | 'other_ecv'): boolean {
  const comorbidities = (patient.comorbidities || [])
    .map(c => normalize(c))
    .filter(c => !c.includes('sin ') && !c.includes('no evaluado') && !c.includes('s/erc'));
  const fullText = comorbidities.join(' | ');

  const keywords: Record<string, string[]> = {
    hta: ['hipertension', 'hta'],
    dm: ['diabet', 'dm2', 'dmt2', 'dm', 'db2', 'db'],
    dlp: ['dislipid', 'dlp'],
    ob: ['obesidad', 'obeso', 'imc >', 'sobrepeso'],
    smoke: ['tabaquismo', 'fumador', 'tabaco', 'cigarrillo'],
    iam: ['iam', 'infarto', 'miocardio', 'coronario'],
    acv: ['acv', 'ataque cerebrovascular', 'isquemico', 'hemorragico', 'stroke'],
    erc: ['enfermedad renal', 'erc', 'irc', 'nefropatia'],
    other_ecv: ['insuficiencia cardiaca', 'angina', 'periferica', 'estenosis', 'aneurisma', 'soplo', 'arritmia', 'fibrilacion', 'other_ecv', 'ecv']
  };

  return keywords[type].some(key => {
    // Para palabras cortas como 'dm', 'erc' o 'hta', buscamos coincidencia exacta o con delimitadores
    if (key.length <= 3) {
      const regex = new RegExp(`(^|[^a-z0-9])${key}([^a-z0-9]|$)`, 'i');
      return comorbidities.some(c => regex.test(c));
    }
    // Para frases o palabras largas, buscamos inclusión parcial
    return comorbidities.some(c => c.includes(key));
  });
}

/**
 * Parseo robusto de fechas YYYY-MM-DD o DD-MM-YYYY
 */
export const parseDateRobust = (dateStr?: string | null) => {
  if (!dateStr) return null;
  const parts = dateStr.split(/[-/]/);
  let y, m, d;
  if (parts[0].length === 4) {
    [y, m, d] = parts.map(Number);
  } else {
    [d, m, y] = parts.map(Number);
  }
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return startOfDay(new Date(y, m - 1, d));
};

/**
 * REGLA MAESTRA: Un paciente está "Bajo Control" si:
 * 1. Su estado en DB no es 'Inactivo' manualmente.
 * 2. Tiene al menos un registro (encuentro) en los últimos 12 meses.
 */
export function isPatientBajoControl(patient: Patient): boolean {
  if (patient.status === 'Inactivo') return false;
  
  // Si no hay fecha de último encuentro, no puede estar bajo control
  if (!patient.lastEncounterDate) return false;
  
  const lastDate = parseDateRobust(patient.lastEncounterDate);
  if (!lastDate) return false;

  const dateLimit = subMonths(SIMULATION_DATE, 12);
  // Se incluye si la fecha es igual o posterior al límite (hace 12 meses)
  return !isBefore(lastDate, dateLimit);
}

/**
 * Devuelve el estado efectivo (visual) de un paciente considerando la regla de los 12 meses.
 */
export function getPatientEffectiveStatus(patient: Patient): 'Activo' | 'Inactivo' {
    return isPatientBajoControl(patient) ? 'Activo' : 'Inactivo';
}

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
 */
function normalizeStaffType(raw: string): StaffType {
  if (!raw) return null;
  const s = normalize(raw).toUpperCase();
  if (s.includes("MEDICO")) return "MEDICO";
  if (s.includes("ENFERMER")) return "ENFERMERA";
  if (s.includes("NUTRICION")) return "NUTRICIONISTA";
  return null;
}

function getLatestDates(encounters: Encounter[]) {
  const latest = {
    ultimaMedico: null as string | null,
    ultimaEnfermera: null as string | null,
    ultimaNutricionista: null as string | null,
    ultimaCualquiera: null as string | null,
  };

  const sorted = [...encounters].sort((a, b) => new Date(a.fechaAtencion).getTime() - new Date(b.fechaAtencion).getTime());
  const reversed = [...sorted].reverse();

  if (reversed.length > 0) {
    latest.ultimaCualquiera = reversed[0].fechaAtencion;
  }

  reversed.forEach(e => {
    const type = normalizeStaffType(e.professional?.type || "");
    if (!type) return;

    if (type === "MEDICO" && !latest.ultimaMedico) latest.ultimaMedico = e.fechaAtencion;
    if (type === "ENFERMERA" && !latest.ultimaEnfermera) latest.ultimaEnfermera = e.fechaAtencion;
    if (type === "NUTRICIONISTA" && !latest.ultimaNutricionista) latest.ultimaNutricionista = e.fechaAtencion;
  });

  return latest;
}

function computeNextControls(risk: string | null, dates: ReturnType<typeof getLatestDates>) {
  const { ultimaMedico, ultimaEnfermera, ultimaCualquiera } = dates;

  let fechaUltima: string | null = null;
  let tipoUltimo: "MEDICO" | "ENFERMERA" | null = null;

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

  if (!fechaUltima && (ultimaCualquiera || risk)) {
      fechaUltima = ultimaCualquiera || SIMULATION_DATE.toISOString().split('T')[0];
      tipoUltimo = "ENFERMERA"; 
  }

  if (!fechaUltima || !tipoUltimo || !risk || risk === 'Desconocido') {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const baseDate = parseDateRobust(fechaUltima) || SIMULATION_DATE;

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

function computeVigencia(lastDateStr: string | null | undefined, monthsVigencia: number, simulationDate: Date) {
    if (!lastDateStr) return { status: 'Sin Registro' as const, dueDate: null };
    
    if (String(lastDateStr).includes("Vigente")) {
        const dueDate = add(simulationDate, { months: monthsVigencia });
        return { 
            status: 'Vigente' as const, 
            lastDate: "Vigente", 
            dueDate: dueDate.toISOString().split('T')[0] 
        };
    }

    const lastDate = parseDateRobust(lastDateStr);
    if (!lastDate) return { status: 'Sin Registro' as const, dueDate: null };

    const dueDate = add(lastDate, { months: monthsVigencia });
    const daysUntilDue = differenceInDays(dueDate, simulationDate);
    
    let status: 'Vigente' | 'Próximo a Vencer' | 'Atrasado' = 'Vigente';
    if (isAfter(simulationDate, dueDate)) {
        status = 'Atrasado';
    } else if (daysUntilDue <= 30) {
        status = 'Próximo a Vencer';
    }
    
    return { status, lastDate: lastDateStr, dueDate: dueDate.toISOString().split('T')[0] };
}

export function computeClinicalStatus(
    patient: Patient, 
    encounters: Encounter[], 
    rules: ClinicalRules
): { updatedPatient: Patient } {

  const newPatientData = { ...patient };

  // 1. Agregación de Comorbilidades y Medicamentos PRIMERO
  const comorbiditiesSet = new Set<string>();
  const medsSet = new Set<string>();
  
  encounters.forEach(e => {
    if (e.diabetes) comorbiditiesSet.add('Diabetes');
    if (e.hipertension) comorbiditiesSet.add('Hipertensión');
    if (e.dislipidemia) comorbiditiesSet.add('Dislipidemia');
    if (e.obesidad) comorbiditiesSet.add('Obesidad');
    e.diagnosticos?.forEach(d => {
      const cleanD = String(d || "").trim();
      if (cleanD) comorbiditiesSet.add(cleanD);
    });
    e.medications?.forEach(m => {
        const cleanM = String(m || "").trim();
        if (cleanM) medsSet.add(cleanM);
    });
  });
  newPatientData.comorbidities = Array.from(comorbiditiesSet);
  newPatientData.medications = Array.from(medsSet);

  // 2. Metadatos básicos
  const edad = patient.edadAnos ?? 0;
  const sortedByDate = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const mostRecentEncounter = sortedByDate[0];
  const lastActivityDate = mostRecentEncounter?.fechaAtencion || patient.lastEncounterDate;

  // Inactivación automática por pérdida de seguimiento (12 meses)
  const lastDateObj = parseDateRobust(lastActivityDate);
  const dateLimit = subMonths(SIMULATION_DATE, 12);
  
  if (!lastDateObj || isBefore(lastDateObj, dateLimit)) {
    newPatientData.status = 'Inactivo';
  }

  // 3. Riesgo Cardiovascular
  const lastRiskEntry = sortedByDate.find(e => e.riesgoCardiovascular && e.riesgoCardiovascular !== 'Desconocido');
  if (lastRiskEntry?.riesgoCardiovascular) {
    const r = lastRiskEntry.riesgoCardiovascular.toUpperCase();
    if (r.includes('ALTO')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('MODERADO') || r.includes('MEDIO')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('BAJO')) newPatientData.riskLevel = 'Bajo';
  }

  const isVigenteData = (dateStr?: string | null) => {
    const d = parseDateRobust(dateStr);
    return d ? !isBefore(d, dateLimit) : false;
  };

  // 4. Metas Diabetes (SÓLO PARA DIABÉTICOS)
  const isDM = hasDiagnostic(newPatientData, 'dm');
  const lastHba1c = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  
  if (isDM && lastHba1c && lastHba1c.resultadoHemoglobinaGlicosilada != null) {
    const val = lastHba1c.resultadoHemoglobinaGlicosilada;
    const meta = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    const vigente = isVigenteData(lastHba1c.fechaAtencion);
    
    newPatientData.compensationDM2 = { 
        status: !vigente ? 'Sin Datos' : (val < meta ? 'Compensado' : 'No Compensado'), 
        isIndividualized: false,
        value: val, 
        goal: `<${meta}%`, 
        date: lastHba1c.fechaAtencion 
    };
  } else {
    newPatientData.compensationDM2 = { status: 'Sin Datos', isIndividualized: false };
  }

  // 5. Metas Hipertensión (SÓLO PARA HIPERTENSOS)
  const isHTA = hasDiagnostic(newPatientData, 'hta');
  const lastPA = getLatestEncounterWithValue(encounters, 'presionSistolica');
  
  if (isHTA && lastPA && lastPA.presionSistolica != null && lastPA.presionDiastolica != null) {
    const pas = lastPA.presionSistolica;
    const pad = lastPA.presionDiastolica;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    const vigente = isVigenteData(lastPA.fechaAtencion);
    
    newPatientData.compensationHTA = { 
        status: !vigente ? 'Sin Datos' : (pas < meta.pas && pad < meta.pad ? 'Compensado' : 'No Compensado'), 
        isIndividualized: false,
        value: pas, 
        value2: pad, 
        goal: `<${meta.pas}/${meta.pad}`, 
        date: lastPA.fechaAtencion 
    };
  } else {
    newPatientData.compensationHTA = { status: 'Sin Datos', isIndividualized: false };
  }

  // Add latest VFG and LDL values
  newPatientData.lastVFG = (() => {
      const e = getLatestEncounterWithValue(encounters, 'velocidadFiltracionGlomerular');
      return e ? { value: e.velocidadFiltracionGlomerular!, date: e.fechaAtencion } : null;
  })();
  newPatientData.lastLDL = (() => {
      const e = getLatestEncounterWithValue(encounters, 'colesterolLDL');
      return e ? { value: e.colesterolLDL!, date: e.fechaAtencion } : null;
  })();

  // 6. Vigencias de Exámenes
  const lastECG = getLatestEncounterWithValue(encounters, 'fechaUltimoElectrocardiograma');
  const lastRAC = getLatestEncounterWithValue(encounters, 'fechaUltimoRAC');
  const lastVFG = getLatestEncounterWithValue(encounters, 'velocidadFiltracionGlomerular');
  const lastFO = sortedByDate.find(e => (e.vigenciaFondoOjo && e.vigenciaFondoOjo !== ''));

  newPatientData.vigencias = {
    ecg: computeVigencia(lastECG?.fechaUltimoElectrocardiograma, rules.vigencias.ecgMeses, SIMULATION_DATE),
    rac: computeVigencia(lastRAC?.fechaUltimoRAC || lastRAC?.fechaAtencion, rules.vigencias.racMeses, SIMULATION_DATE),
    vfg: computeVigencia(lastVFG?.fechaAtencion, 12, SIMULATION_DATE),
    fondoOjo: computeVigencia(lastFO?.vigenciaFondoOjo || lastFO?.fechaAtencion, rules.vigencias.fondoOjoMeses, SIMULATION_DATE),
  };

  // 7. Controles de Seguimiento
  if (newPatientData.status !== 'Inactivo') {
    const dates = getLatestDates(encounters);
    const nextControls = computeNextControls(newPatientData.riskLevel || 'Desconocido', dates);
    newPatientData.nextControls = { ...nextControls, updatedAt: new Date().toISOString() } as any;
  }

  // 8. Campos adicionales REM P04
  const lastFoot = getLatestEncounterWithValue(encounters, 'footEvaluation');
  newPatientData.footEvaluation = lastFoot?.footEvaluation || null;
  
  const lastUlcer = encounters.find(e => e.activeUlcer === true);
  newPatientData.activeUlcer = !!lastUlcer;
  
  const lastAmpu = encounters.find(e => e.vascularAmputation === true);
  newPatientData.vascularAmputation = !!lastAmpu;
  
  const lastRetin = encounters.find(e => e.retinopatia === true);
  newPatientData.retinopatia = !!lastRetin;
  
  const lastInsul = encounters.find(e => e.insulina === true);
  newPatientData.insulina = !!lastInsul;

  const lastRiesgo = sortedByDate.find(e => e.riesgoCardiovascular);
  newPatientData.riesgoCardiovascular = lastRiesgo?.riesgoCardiovascular || null;
  
  return { updatedPatient: newPatientData };
}