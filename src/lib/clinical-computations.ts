'use client';
// ARCHIVO DE SIMULACIÓN - En producción, esta lógica debería vivir en Cloud Functions.

import type { Patient, Encounter, ClinicalRules, Appointment } from './types';
import { add, differenceInMonths, parseISO, isAfter } from 'date-fns';

function getLatestEncounterWithValue<K extends keyof Encounter>(
  encounters: Encounter[],
  key: K
): Encounter | undefined {
  return encounters
    .filter(e => e[key] !== null && e[key] !== undefined && e[key] !== '')
    .sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
}

function getImcStatus(imc: number, age: number): string {
    if (age < 65) {
        if (imc < 18.5) return 'Bajo Peso';
        if (imc < 25) return 'Normal';
        if (imc < 30) return 'Sobrepeso';
        return 'Obesidad';
    } else {
        if (imc < 23) return 'Bajo Peso';
        if (imc < 28) return 'Normal';
        if (imc < 32) return 'Sobrepeso';
        return 'Obesidad';
    }
}

export function computeClinicalStatus(
    patient: Patient, 
    encounters: Encounter[], 
    rules: ClinicalRules
): { updatedPatient: Patient, nextAppointment?: Appointment } {

  const edad = patient.edadAnos ?? 0;
  const newPatientData = { ...patient };
  const now = new Date();
  const lastEncounter = encounters.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];

  // 0. Gestión de Estado (Activo/Inactivo)
  if (lastEncounter) {
    const monthsSinceLastEncounter = differenceInMonths(now, new Date(lastEncounter.fechaAtencion));
    // Solo inactivar si la fecha es pasada y han pasado más de 12 meses reales
    if (monthsSinceLastEncounter >= 12 && patient.status !== 'Inactivo') {
      newPatientData.status = 'Inactivo';
    } else if (monthsSinceLastEncounter < 12 && patient.status === 'Inactivo') {
      newPatientData.status = 'Activo';
    }
  }

  // 1. Compensación HTA (Última en 12 meses)
  const lastPAEncounter = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPAEncounter && lastPAEncounter.presionSistolica && lastPAEncounter.presionDiastolica) {
    const { presionSistolica: pas, presionDiastolica: pad, fechaAtencion } = lastPAEncounter;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    
    // Vigencia de 12 meses para HTA
    const monthsDiff = differenceInMonths(now, new Date(fechaAtencion));
    
    if (monthsDiff >= 12) {
      newPatientData.compensationHTA = { status: 'Sin Datos', value: pas, value2: pad, goal: 'Control vencido', date: fechaAtencion };
    } else if (pas < meta.pas && pad < meta.pad) {
      newPatientData.compensationHTA = { status: 'Compensado', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    } else {
      newPatientData.compensationHTA = { status: 'No Compensado', value: pas, value2: pad, goal: `<${meta.pas}/${meta.pad}`, date: fechaAtencion };
    }
  }

  // 2. Compensación DM2 (Última en 12 meses)
  const lastHba1cEncounter = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1cEncounter && lastHba1cEncounter.resultadoHemoglobinaGlicosilada) {
    const { resultadoHemoglobinaGlicosilada: hba1c, fechaAtencion } = lastHba1cEncounter;
    const meta = edad >= 80 ? rules.metasDM2.mayorIgual80 : rules.metasDM2.menor80;
    const vigenciaMax = rules.metasDM2?.vigenciaMeses || 12;

    const monthsDiff = differenceInMonths(now, new Date(fechaAtencion));

    // Solo marcar como vencido si la diferencia de meses es positiva (pasada) y mayor al límite
    if (monthsDiff >= vigenciaMax) {
        newPatientData.compensationDM2 = { status: 'Sin Datos', value: hba1c, goal: 'Examen vencido', date: fechaAtencion };
    } else if (hba1c < meta.hba1c) {
        newPatientData.compensationDM2 = { status: 'Compensado', value: hba1c, goal: `<${meta.hba1c}%`, date: fechaAtencion };
    } else {
        newPatientData.compensationDM2 = { status: 'No Compensado', value: hba1c, goal: `<${meta.hba1c}%`, date: fechaAtencion };
    }
  }

  // 3. Estado Nutricional
  const lastImcEncounter = getLatestEncounterWithValue(encounters, 'imc');
  if (lastImcEncounter && lastImcEncounter.imc) {
      newPatientData.lastImc = lastImcEncounter.imc;
      newPatientData.lastImcStatus = getImcStatus(lastImcEncounter.imc, edad);
  }

  // 4. Nivel de Riesgo y Comorbilidades
  const lastRiskEncounter = encounters
    .filter(e => e.riesgoCardiovascular && e.riesgoCardiovascular !== 'Desconocido' && e.riesgoCardiovascular !== '')
    .sort((a, b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
  
  if (lastRiskEncounter?.riesgoCardiovascular) {
    const raw = String(lastRiskEncounter.riesgoCardiovascular).toLowerCase();
    if (raw.includes('alto')) {
      newPatientData.riskLevel = 'Alto';
    } else if (raw.includes('medio') || raw.includes('moderado')) {
      newPatientData.riskLevel = 'Moderado';
    } else if (raw.includes('bajo')) {
      newPatientData.riskLevel = 'Bajo';
    } else {
      newPatientData.riskLevel = patient.riskLevel || 'Desconocido';
    }
  } else {
    newPatientData.riskLevel = patient.riskLevel || 'Desconocido';
  }
  
  const existingComorbidities = new Set<string>(patient.comorbidities || []);
   if (getLatestEncounterWithValue(encounters, 'diabetes')) existingComorbidities.add('Diabetes');
   if (getLatestEncounterWithValue(encounters, 'hipertension')) existingComorbidities.add('Hipertensión');
   if (getLatestEncounterWithValue(encounters, 'dislipidemia')) existingComorbidities.add('Dislipidemia');
  newPatientData.comorbidities = Array.from(existingComorbidities);

  // 5. Próxima cita (Solo si el paciente está activo)
  let nextAppointment: Appointment | undefined = undefined;
  
  if (newPatientData.status === 'Activo' && lastEncounter && newPatientData.riskLevel && newPatientData.riskLevel !== 'Desconocido') {
    const monthsToAdd = rules.frecuenciaCitasMeses[newPatientData.riskLevel as keyof typeof rules.frecuenciaCitasMeses] || 6;
    const nextDate = add(new Date(lastEncounter.fechaAtencion), { months: monthsToAdd });

    const lastProfessional = lastEncounter.professional?.type?.toLowerCase() ?? '';
    let nextProfessional = 'Enfermera'; 
    
    if (lastProfessional.includes('enfermera')) {
      nextProfessional = 'Médico';
    } else if (lastProfessional.includes('médico') || lastProfessional.includes('medico')) {
      nextProfessional = 'Nutricionista';
    } else if (lastProfessional.includes('nutricionista')) {
      nextProfessional = 'Enfermera';
    }

    newPatientData.nextAppointment = {
        professional: nextProfessional,
        date: nextDate.toISOString(),
        status: 'Programada'
    };
    
    nextAppointment = {
        id: '',
        patientId: newPatientData.id,
        patientName: newPatientData.nombre,
        patientRut: newPatientData.id,
        professional: nextProfessional,
        scheduledDate: nextDate,
        status: 'Programada',
        reason: 'Control Programático PSCV',
        riskLevel: newPatientData.riskLevel,
        createdAt: new Date(),
        updatedAt: new Date()
    };
  } else if (newPatientData.status === 'Inactivo') {
      newPatientData.nextAppointment = undefined;
  }
  
  return { updatedPatient: newPatientData, nextAppointment };
}
