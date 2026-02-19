import type { Patient } from "@/lib/types";
import { isPatientBajoControl, hasDiagnostic } from "@/lib/clinical-computations";

export const ageGroups = [
  "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49",
  "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80+",
] as const;

export type AgeGroup = (typeof ageGroups)[number];

type GenderData = { hombres: number; mujeres: number; };
type ConceptData = { total: GenderData; byAge: Record<AgeGroup, GenderData>; };
type ReportSection = Record<string, ConceptData>;

export type RemPData = {
  sections: { A: ReportSection; B: ReportSection; C: ReportSection; };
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
  return { total: { hombres: 0, mujeres: 0 }, byAge };
};

const createReportSections = (): RemPData => ({
  sections: {
    A: {
      "NUMERO DE PERSONAS EN PSCV": createEmptyConcept(),
      "Hipertensión Arterial": createEmptyConcept(),
      "Diabetes Mellitus tipo 2": createEmptyConcept(),
      "Dislipidemia": createEmptyConcept(),
      "Tabaquismo ≥ 55 años": createEmptyConcept(),
      "Antecedentes de Infarto Agudo al Miocardio (IAM)": createEmptyConcept(),
      "Antecedentes de Ataque Cerebro Vascular (ACV)": createEmptyConcept(),
      "Antecedentes de otras ECV": createEmptyConcept(),
      "Clasificación del Riesgo Cardiovascular": createEmptyConcept(),
      "Bajo": createEmptyConcept(),
      "Moderado": createEmptyConcept(),
      "Alto": createEmptyConcept(),
    },
    B: {
      "Hipertensión Compensada (según edad)": createEmptyConcept(),
      "Diabetes Compensada (según edad)": createEmptyConcept(),
      "HbA1C < 7% (< 80 años)": createEmptyConcept(),
      "HbA1C < 8% (≥ 80 años)": createEmptyConcept(),
      "PA < 140/90 mmHg (< 80 años)": createEmptyConcept(),
      "PA < 150/90 mmHg (≥ 80 años)": createEmptyConcept(),
      "Colesterol LDL < 100 mg/dL": createEmptyConcept(),
    },
    C: {
      "Variables de Seguimiento al Corte": createEmptyConcept(),
      "Con Fondo de Ojo vigente": createEmptyConcept(),
      "Con ECG vigente": createEmptyConcept(),
      "Con RAC vigente": createEmptyConcept(),
      "Fumadores actuales": createEmptyConcept(),
    }
  }
});

export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createReportSections();
  
  /**
   * REGLA DE ORO REM-P: Solo contabilizar pacientes Bajo Control (< 12 meses de registro)
   */
  const activePatients = patients.filter(p => isPatientBajoControl(p));

  const inc = (section: ReportSection, key: string, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    const concept = section[key];
    if (!concept) return;
    concept.total[gender]++;
    concept.byAge[ageGroup][gender]++;
  };

  for (const p of activePatients) {
    const ageGroup = getAgeGroup(p.edadAnos);
    if (!ageGroup) continue;

    const gender = p.sexo === "Masculino" ? "hombres" : "mujeres";
    const isHTA = hasDiagnostic(p, 'hta');
    const isDM = hasDiagnostic(p, 'dm');
    const isDLP = hasDiagnostic(p, 'dlp');
    const isSmoke = hasDiagnostic(p, 'smoke');

    const secA = data.sections.A;
    inc(secA, "NUMERO DE PERSONAS EN PSCV", ageGroup, gender);
    if (isHTA) inc(secA, "Hipertensión Arterial", ageGroup, gender);
    if (isDM) inc(secA, "Diabetes Mellitus tipo 2", ageGroup, gender);
    if (isDLP) inc(secA, "Dislipidemia", ageGroup, gender);
    if (isSmoke && p.edadAnos && p.edadAnos >= 55) inc(secA, "Tabaquismo ≥ 55 años", ageGroup, gender);
    if (hasDiagnostic(p, 'iam')) inc(secA, "Antecedentes de Infarto Agudo al Miocardio (IAM)", ageGroup, gender);
    if (hasDiagnostic(p, 'acv')) inc(secA, "Antecedentes de Ataque Cerebro Vascular (ACV)", ageGroup, gender);

    if (p.riskLevel === "Bajo") inc(secA, "Bajo", ageGroup, gender);
    if (p.riskLevel === "Moderado") inc(secA, "Moderado", ageGroup, gender);
    if (p.riskLevel === "Alto") inc(secA, "Alto", ageGroup, gender);

    const secB = data.sections.B;
    if (isHTA && p.compensationHTA?.status === 'Compensado') {
        inc(secB, "Hipertensión Compensada (según edad)", ageGroup, gender);
        if (p.edadAnos && p.edadAnos < 80) inc(secB, "PA < 140/90 mmHg (< 80 años)", ageGroup, gender);
        if (p.edadAnos && p.edadAnos >= 80) inc(secB, "PA < 150/90 mmHg (≥ 80 años)", ageGroup, gender);
    }
    if (isDM && p.compensationDM2?.status === 'Compensado') {
        inc(secB, "Diabetes Compensada (según edad)", ageGroup, gender);
        if (p.edadAnos && p.edadAnos < 80) inc(secB, "HbA1C < 7% (< 80 años)", ageGroup, gender);
        if (p.edadAnos && p.edadAnos >= 80) inc(secB, "HbA1C < 8% (≥ 80 años)", ageGroup, gender);
    }
    
    const secC = data.sections.C;
    if (p.vigencias?.fondoOjo?.status === 'Vigente') inc(secC, "Con Fondo de Ojo vigente", ageGroup, gender);
    if (p.vigencias?.ecg?.status === 'Vigente') inc(secC, "Con ECG vigente", ageGroup, gender);
    if (p.vigencias?.rac?.status === 'Vigente') inc(secC, "Con RAC vigente", ageGroup, gender);
    if (isSmoke) inc(secC, "Fumadores actuales", ageGroup, gender);
  }

  return data;
};