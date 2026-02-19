
import type { Patient } from "@/lib/types";
import { isBefore, startOfDay, subMonths } from "date-fns";

export const ageGroups = [
  "15-19",
  "20-24",
  "25-29",
  "30-34",
  "35-39",
  "40-44",
  "45-49",
  "50-54",
  "55-59",
  "60-64",
  "65-69",
  "70-74",
  "75-79",
  "80+",
] as const;

export type AgeGroup = (typeof ageGroups)[number];

type GenderData = {
  hombres: number;
  mujeres: number;
};

type ConceptData = {
  total: GenderData;
  byAge: Record<AgeGroup, GenderData>;
};

type ReportSection = Record<string, ConceptData>;

export type RemPData = {
  sections: {
    A: ReportSection;
    B: ReportSection;
    C: ReportSection;
  };
};

const getAgeGroup = (age?: number | null): AgeGroup | null => {
  if (age === null || age === undefined || isNaN(age)) return null;
  if (age >= 15 && age <= 19) return "15-19";
  if (age >= 20 && age <= 24) return "20-24";
  if (age >= 25 && age <= 29) return "25-29";
  if (age >= 30 && age <= 34) return "30-34";
  if (age >= 35 && age <= 39) return "35-39";
  if (age >= 40 && age <= 44) return "40-44";
  if (age >= 45 && age <= 49) return "45-49";
  if (age >= 50 && age <= 54) return "50-54";
  if (age >= 55 && age <= 59) return "55-59";
  if (age >= 60 && age <= 64) return "60-64";
  if (age >= 65 && age <= 69) return "65-69";
  if (age >= 70 && age <= 74) return "70-74";
  if (age >= 75 && age <= 79) return "75-79";
  if (age >= 80) return "80+";
  return null;
};

const createEmptyConcept = (): ConceptData => {
  const byAge: any = {};
  for (const group of ageGroups) {
    byAge[group] = { hombres: 0, mujeres: 0 };
  }
  return {
    total: { hombres: 0, mujeres: 0 },
    byAge,
  };
};

const createReportSections = (): RemPData => {
  return {
    sections: {
      A: {
        "NUMERO DE PERSONAS EN PSCV": createEmptyConcept(),
        "Hipertensión Arterial": createEmptyConcept(),
        "Diabetes Mellitus tipo 2": createEmptyConcept(),
        "Dislipidemia": createEmptyConcept(),
        "Tabaquismo ≥ 55 años": createEmptyConcept(),
        "Antecedentes de Infarto Agudo al Miocardio (IAM)": createEmptyConcept(),
        "Antecedentes de Ataque Cerebro Vascular (ACV)": createEmptyConcept(),
        "Antecedentes de otras Enfermedades Cardiovasculares ECV (excepto IAM y ACV)": createEmptyConcept(),
        "Clasificación del Riesgo Cardiovascular": createEmptyConcept(), // Header
        "Bajo": createEmptyConcept(),
        "Moderado": createEmptyConcept(),
        "Alto": createEmptyConcept(),
      },
      B: {
        "Personas con Hipertensión Compensada (PA según edad)": createEmptyConcept(),
        "Personas con Diabetes Compensada (HbA1c según edad)": createEmptyConcept(),
        "HbA1C < 7% (Población < 80 años)": createEmptyConcept(),
        "HbA1C < 8% (Población ≥ 80 años)": createEmptyConcept(),
        "PA < 140/90 mmHg (Población < 80 años)": createEmptyConcept(),
        "PA < 150/90 mmHg (Población ≥ 80 años)": createEmptyConcept(),
        "Colesterol LDL < 100 mg/dL": createEmptyConcept(),
        "Triple Meta Lograda (HbA1c + PA + LDL)": createEmptyConcept(),
      },
      C: {
        "Variables de Seguimiento al Corte": createEmptyConcept(), // Header
        "Con Fondo de Ojo vigente": createEmptyConcept(),
        "Con ECG vigente": createEmptyConcept(),
        "Con RAC (Albúmina/Creatinina) vigente": createEmptyConcept(),
        "Con evaluación de pie vigente (Diabéticos)": createEmptyConcept(),
        "En tratamiento con Insulina": createEmptyConcept(),
        "En tratamiento con Estatinas": createEmptyConcept(),
        "Fumadores actuales en el programa": createEmptyConcept(),
      },
    },
  };
};

const normalizeStr = (s: string): string => 
  String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Helper de parseo robusto para el agregador
const parseDateRobust = (dateStr?: string | null) => {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  let y, m, d;
  if (parts[0].length === 4) {
    [y, m, d] = parts.map(Number);
  } else {
    [d, m, y] = parts.map(Number);
  }
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return startOfDay(new Date(y, m - 1, d));
};

export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createReportSections();
  const simulationDate = startOfDay(new Date(2026, 1, 18));
  const dateLimit = subMonths(simulationDate, 12);

  // REGLA: Solo se consideran pacientes ACTIVOS con registro en los últimos 12 meses
  const activePatients = patients.filter(p => {
      if (p.status === 'Inactivo') return false;
      if (!p.lastEncounterDate) return false;
      const lastDate = parseDateRobust(p.lastEncounterDate);
      if (!lastDate) return false;
      return !isBefore(lastDate, dateLimit);
  });

  const increment = (concept: ConceptData, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    concept.total[gender]++;
    concept.byAge[ageGroup][gender]++;
  };

  const inc = (section: ReportSection, key: string, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    const concept = section[key];
    if (!concept) return; 
    increment(concept, ageGroup, gender);
  };

  for (const p of activePatients) {
    const age = p.edadAnos;
    const ageGroup = getAgeGroup(age);
    if (!ageGroup) continue;

    const gender = p.sexo === "Masculino" ? "hombres" : "mujeres";
    const comorbidities = p.comorbidities?.map(c => normalizeStr(c)) || [];

    const isDiabetic = comorbidities.some(c => c.includes('diabet'));
    const isHypertensive = comorbidities.some(c => c.includes('hipertension'));
    const isDislipidemic = comorbidities.some(c => c.includes('dislipid'));
    const isSmoker = comorbidities.some(c => c.includes('tabaquismo') || c.includes('fumador'));
    const hasIAM = comorbidities.some(c => c.includes('iam') || c.includes('infarto'));
    const hasACV = comorbidities.some(c => c.includes('acv') || c.includes('cerebrovascular'));

    // SECCIÓN A
    const secA = data.sections.A;
    inc(secA, "NUMERO DE PERSONAS EN PSCV", ageGroup, gender);
    if (isHypertensive) inc(secA, "Hipertensión Arterial", ageGroup, gender);
    if (isDiabetic) inc(secA, "Diabetes Mellitus tipo 2", ageGroup, gender);
    if (isDislipidemic) inc(secA, "Dislipidemia", ageGroup, gender);
    if (isSmoker && age && age >= 55) inc(secA, "Tabaquismo ≥ 55 años", ageGroup, gender);
    if (hasIAM) inc(secA, "Antecedentes de Infarto Agudo al Miocardio (IAM)", ageGroup, gender);
    if (hasACV) inc(secA, "Antecedentes de Ataque Cerebro Vascular (ACV)", ageGroup, gender);

    if (p.riskLevel === "Bajo") inc(secA, "Bajo", ageGroup, gender);
    if (p.riskLevel === "Moderado") inc(secA, "Moderado", ageGroup, gender);
    if (p.riskLevel === "Alto") inc(secA, "Alto", ageGroup, gender);

    // SECCIÓN B (Aquí las compensaciones ya vienen filtradas por vigencia desde el objeto Patient)
    const secB = data.sections.B;
    if (isHypertensive && p.compensationHTA?.status === 'Compensado') {
        inc(secB, "Personas con Hipertensión Compensada (PA según edad)", ageGroup, gender);
        if (age && age < 80) inc(secB, "PA < 140/90 mmHg (Población < 80 años)", ageGroup, gender);
        if (age && age >= 80) inc(secB, "PA < 150/90 mmHg (Población ≥ 80 años)", ageGroup, gender);
    }
    if (isDiabetic && p.compensationDM2?.status === 'Compensado') {
        inc(secB, "Personas con Diabetes Compensada (HbA1c según edad)", ageGroup, gender);
        if (age && age < 80) inc(secB, "HbA1C < 7% (Población < 80 años)", ageGroup, gender);
        if (age && age >= 80) inc(secB, "HbA1C < 8% (Población ≥ 80 años)", ageGroup, gender);
    }
    
    // SECCIÓN C
    const secC = data.sections.C;
    if (p.vigencias?.fondoOjo?.status === 'Vigente') inc(secC, "Con Fondo de Ojo vigente", ageGroup, gender);
    if (p.vigencias?.ecg?.status === 'Vigente') inc(secC, "Con ECG vigente", ageGroup, gender);
    if (p.vigencias?.rac?.status === 'Vigente') inc(secC, "Con RAC (Albúmina/Creatinina) vigente", ageGroup, gender);
    if (isDiabetic && p.vigencias?.fondoOjo?.status === 'Vigente') inc(secC, "Con evaluación de pie vigente (Diabéticos)", ageGroup, gender);
    if (p.medications?.some(m => normalizeStr(m).includes('insulina'))) inc(secC, "En tratamiento con Insulina", ageGroup, gender);
    if (p.medications?.some(m => normalizeStr(m).includes('estatina') || normalizeStr(m).includes('atorvastatina'))) inc(secC, "En tratamiento con Estatinas", ageGroup, gender);
    if (isSmoker) inc(secC, "Fumadores actuales en el programa", ageGroup, gender);
  }

  return data;
};
