'use client';

import type { Patient, Encounter, ClinicalRules, StaffType } from './types';
import { add, isAfter, startOfDay, differenceInDays } from 'date-fns';

/**
 * Normaliza el tipo de funcionario basándose en el string raw.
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
      fechaUltima = ultimaCualquiera || "2026-02-18";
      tipoUltimo = "ENFERMERA"; 
  }

  if (!fechaUltima || !tipoUltimo || !risk || risk === 'Desconocido') {
    return { medico: null, enfermera: null, nutricionista: null, basedOn: { lastDate: null, lastType: null } };
  }

  const [y, m, d] = fechaUltima.split('-').map(Number);
  const baseDate = new Date(y, m - 1, d);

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
            lastDate: lastDateStr, 
            dueDate: dueDate.toISOString().split('T')[0] 
        };
    }

    const [y, m, d] = lastDateStr.split('-').map(Number);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return { status: 'Sin Registro' as const, dueDate: null };

    const lastDate = startOfDay(new Date(y, m - 1, d));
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

  const edad = patient.edadAnos ?? 0;
  const newPatientData = { ...patient };
  const simulationDate = startOfDay(new Date(2026, 1, 18)); 

  const sortedByDate = [...encounters].sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const mostRecentEncounter = sortedByDate[0];
  const lastActivityDate = mostRecentEncounter?.fechaAtencion || patient.lastEncounterDate;

  // Función crítica: Define si un dato es válido (menos de 12 meses)
  const isVigenteData = (dateStr?: string | null) => {
    if (!dateStr) return false;
    if (dateStr.includes("Vigente")) return true;

    const parts = dateStr.split('-');
    // Manejar tanto YYYY-MM-DD como DD-MM-YYYY por seguridad
    let y, m, d;
    if (parts[0].length === 4) {
      [y, m, d] = parts.map(Number);
    } else {
      [d, m, y] = parts.map(Number);
    }
    
    if (isNaN(y)) return false;
    const examDate = startOfDay(new Date(y, m - 1, d));
    const expiryDate = add(examDate, { months: 12 });
    return !isAfter(simulationDate, expiryDate);
  };

  // REGLA SOLICITADA: Inactivación automática por pérdida de seguimiento (12 meses)
  if (!isVigenteData(lastActivityDate)) {
    newPatientData.status = 'Inactivo';
  }

  // Riesgo Cardiovascular
  const lastRiskEntry = sortedByDate.find(e => e.riesgoCardiovascular && e.riesgoCardiovascular !== 'Desconocido');
  if (lastRiskEntry?.riesgoCardiovascular) {
    const r = lastRiskEntry.riesgoCardiovascular.toUpperCase();
    if (r.includes('ALTO')) newPatientData.riskLevel = 'Alto';
    else if (r.includes('MODERADO') || r.includes('MEDIO')) newPatientData.riskLevel = 'Moderado';
    else if (r.includes('BAJO')) newPatientData.riskLevel = 'Bajo';
  }

  // Metas Diabetes: Solo si el dato tiene menos de 12 meses
  const lastHba1c = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1c && lastHba1c.resultadoHemoglobinaGlicosilada != null) {
    const val = lastHba1c.resultadoHemoglobinaGlicosilada;
    const meta = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    const vigente = isVigenteData(lastHba1c.fechaAtencion);
    
    newPatientData.compensationDM2 = { 
        status: !vigente ? 'Sin Datos' : (val < meta ? 'Compensado' : 'No Compensado'), 
        value: val, 
        goal: `<${meta}%`, 
        date: lastHba1c.fechaAtencion 
    };
  } else {
    newPatientData.compensationDM2 = { status: 'Sin Datos' };
  }

  // Metas Hipertensión: Solo si el dato tiene menos de 12 meses
  const lastPA = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPA && lastPA.presionSistolica != null && lastPA.presionDiastolica != null) {
    const pas = lastPA.presionSistolica;
    const pad = lastPA.presionDiastolica;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    const vigente = isVigenteData(lastPA.fechaAtencion);
    
    newPatientData.compensationHTA = { 
        status: !vigente ? 'Sin Datos' : (pas < meta.pas && pad < meta.pad ? 'Compensado' : 'No Compensado'), 
        value: pas, 
        value2: pad, 
        goal: `<${meta.pas}/${meta.pad}`, 
        date: lastPA.fechaAtencion 
    };
  } else {
    newPatientData.compensationHTA = { status: 'Sin Datos' };
  }

  // Vigencias de Exámenes
  const lastECG = getLatestEncounterWithValue(encounters, 'fechaUltimoElectrocardiograma');
  const lastRAC = getLatestEncounterWithValue(encounters, 'fechaUltimoRAC');
  const lastFO = sortedByDate.find(e => (e.vigenciaFondoOjo && e.vigenciaFondoOjo !== ''));

  newPatientData.vigencias = {
    ecg: computeVigencia(lastECG?.fechaUltimoElectrocardiograma, rules.vigencias.ecgMeses, simulationDate),
    rac: computeVigencia(lastRAC?.fechaUltimoRAC || lastRAC?.fechaAtencion, rules.vigencias.racMeses, simulationDate),
    fondoOjo: computeVigencia(lastFO?.vigenciaFondoOjo || lastFO?.fechaAtencion, rules.vigencias.fondoOjoMeses, simulationDate),
  };

  // Agregación de Comorbilidades y Medicamentos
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

  if (newPatientData.status !== 'Inactivo') {
    const dates = getLatestDates(encounters);
    const nextControls = computeNextControls(newPatientData.riskLevel || 'Desconocido', dates);
    newPatientData.nextControls = { ...nextControls, updatedAt: new Date().toISOString() } as any;
  }
  
  return { updatedPatient: newPatientData };
}