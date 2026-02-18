'use client';
// ARCHIVO DE CÓDIGO CLÍNICO - Maneja la lógica de negocio para estados y compensaciones.

import type { Patient, Encounter, ClinicalRules, Appointment } from './types';
import { add, differenceInMonths, isAfter, startOfDay, parseISO } from 'date-fns';

function getLatestEncounterWithValue<K extends keyof Encounter>(
  encounters: Encounter[],
  key: K
): Encounter | undefined {
  return [...encounters]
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
  
  // Ordenamos encuentros por fecha descendente para obtener los más recientes
  const sortedEncounters = [...encounters].sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
  const lastEncounter = sortedEncounters[0];

  // IMPORTANTE: Para simulaciones de fechas futuras (como 2026), 
  // 'now' debe ser al menos tan reciente como el último encuentro registrado.
  let now = startOfDay(new Date());
  if (lastEncounter && isAfter(new Date(lastEncounter.fechaAtencion), now)) {
    now = startOfDay(new Date(lastEncounter.fechaAtencion));
  }

  // 0. Gestión de Estado (Activo/Inactivo)
  if (lastEncounter) {
    const monthsSinceLastEncounter = Math.abs(differenceInMonths(now, new Date(lastEncounter.fechaAtencion)));
    if (monthsSinceLastEncounter >= 12 && patient.status !== 'Inactivo') {
      newPatientData.status = 'Inactivo';
    } else if (monthsSinceLastEncounter < 12 && patient.status === 'Inactivo') {
      newPatientData.status = 'Activo';
    }
  }

  // 1. Compensación HTA (Vigencia 12 meses)
  const lastPAEncounter = getLatestEncounterWithValue(encounters, 'presionSistolica');
  if (lastPAEncounter && lastPAEncounter.presionSistolica != null && lastPAEncounter.presionDiastolica != null) {
    const { presionSistolica: pas, presionDiastolica: pad, fechaAtencion } = lastPAEncounter;
    const meta = edad >= 80 ? rules.metasHTA.mayorIgual80 : rules.metasHTA.menor80;
    
    const examDate = startOfDay(new Date(fechaAtencion));
    const expirationDate = add(examDate, { months: 12 });
    const isExpired = isAfter(now, expirationDate);

    if (isExpired) {
      newPatientData.compensationHTA = { 
        status: 'Sin Datos', 
        value: pas, 
        value2: pad, 
        goal: `<${meta.pas}/${meta.pad}`, 
        date: fechaAtencion 
      };
    } else {
      const isCompensated = pas < meta.pas && pad < meta.pad;
      newPatientData.compensationHTA = { 
        status: isCompensated ? 'Compensado' : 'No Compensado', 
        value: pas, 
        value2: pad, 
        goal: `<${meta.pas}/${meta.pad}`, 
        date: fechaAtencion 
      };
    }
  }

  // 2. Compensación DM2 (Vigencia 12 meses)
  const lastHba1cEncounter = getLatestEncounterWithValue(encounters, 'resultadoHemoglobinaGlicosilada');
  if (lastHba1cEncounter && lastHba1cEncounter.resultadoHemoglobinaGlicosilada != null) {
    const { resultadoHemoglobinaGlicosilada: hba1c, fechaAtencion } = lastHba1cEncounter;
    const metaValue = edad >= 80 ? rules.metasDM2.mayorIgual80.hba1c : rules.metasDM2.menor80.hba1c;
    
    const examDate = startOfDay(new Date(fechaAtencion));
    const expirationDate = add(examDate, { months: 12 });
    const isExpired = isAfter(now, expirationDate);

    if (isExpired) {
        newPatientData.compensationDM2 = { 
          status: 'Sin Datos', 
          value: hba1c, 
          goal: `<${metaValue}%`, 
          date: fechaAtencion 
        };
    } else {
        const isCompensated = hba1c < metaValue;
        newPatientData.compensationDM2 = { 
          status: isCompensated ? 'Compensado' : 'No Compensado', 
          value: hba1c, 
          goal: `<${metaValue}%`, 
          date: fechaAtencion 
        };
    }
  }

  // 3. Estado Nutricional
  const lastImcEncounter = getLatestEncounterWithValue(encounters, 'imc');
  if (lastImcEncounter && lastImcEncounter.imc) {
      newPatientData.lastImc = lastImcEncounter.imc;
      newPatientData.lastImcStatus = getImcStatus(lastImcEncounter.imc, edad);
  }

  // 4. Nivel de Riesgo Cardiovascular - Búsqueda exhaustiva en atenciones
  const lastValidRiskEncounter = sortedEncounters.find(e => 
    e.riesgoCardiovascular && 
    e.riesgoCardiovascular !== 'Desconocido' && 
    e.riesgoCardiovascular !== ''
  );
  
  if (lastValidRiskEncounter?.riesgoCardiovascular) {
    const raw = String(lastValidRiskEncounter.riesgoCardiovascular).toLowerCase();
    if (raw.includes('alto')) {
      newPatientData.riskLevel = 'Alto';
    } else if (raw.includes('moderado')) {
      newPatientData.riskLevel = 'Moderado';
    } else if (raw.includes('bajo')) {
      newPatientData.riskLevel = 'Bajo';
    } else {
      newPatientData.riskLevel = 'Desconocido';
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
    
    // Ciclo de atención: Enfermera -> Médico -> Nutricionista -> Enfermera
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
