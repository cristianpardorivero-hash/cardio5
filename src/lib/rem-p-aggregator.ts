
import type { Patient } from "@/lib/types";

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
        "Enfermedad renal crónica (etapas 1 a 5)": createEmptyConcept(),
        "Bajo": createEmptyConcept(),
        "Moderado": createEmptyConcept(),
        "Alto": createEmptyConcept(),
      },
      B: {
        "PA < 140/90 mmHg": createEmptyConcept(),
        "PA < 150/90 mmHg": createEmptyConcept(),
        "HbA1C<7%": createEmptyConcept(),
        "HbA1C<8%": createEmptyConcept(),
        "HbA1C<7% - PA < 140/90mmHg y Colesterol LDL < 100 mg/dl": createEmptyConcept(),
        "Colesterol LDL < 100 mg/dL": createEmptyConcept(),
        "En tratamiento con Antiagregantes plaquetarios": createEmptyConcept(),
        "En tratamiento con Estatina": createEmptyConcept(),
        "Fumador actual": createEmptyConcept(),
        "En tratamiento con Antiagregantes plaquetarios (IAM)": createEmptyConcept(),
        "En tratamiento con Estatina (IAM)": createEmptyConcept(),
        "Fumador actual (IAM)": createEmptyConcept(),
        "En tratamiento con Antiagregantes plaquetarios (ACV)": createEmptyConcept(),
        "En tratamiento con Estatina (ACV)": createEmptyConcept(),
        "Fumador actual (ACV)": createEmptyConcept(),
      },
      C: {
        "Con razón albúmina creatinina (RAC), vigente": createEmptyConcept(),
        "Con velocidad de filtración glomerular estimada (VFG), vigente": createEmptyConcept(),
        "Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente": createEmptyConcept(),
        "Con fondo de ojo, vigente": createEmptyConcept(),
        "Con atención podológica vigente": createEmptyConcept(),
        "Con ECG vigente": createEmptyConcept(),
        "En tratamiento con insulina": createEmptyConcept(),
        "En tratamiento con insulina que logra meta con HBA1C según edad": createEmptyConcept(),
        "Con HBA1C >= 9 %": createEmptyConcept(),
        "Fumador actual (DM2)": createEmptyConcept(),
        "Con ERC (todas las etapas) y en tratamiento con IECA o ARA II": createEmptyConcept(),
        "Con un examen de colesterol LDL vigente": createEmptyConcept(),
        "Con hipoglicemias recurrentes": createEmptyConcept(),
        "Con amputación por pie diabético": createEmptyConcept(),
        "Con diagnóstico asociado de hipertensión arterial": createEmptyConcept(),
        "Con diagnóstico de enfermedad renal crónica": createEmptyConcept(),
        "Antecedente de ataque cerebro vascular": createEmptyConcept(),
        "Antecedentes de infarto agudo al miocardio": createEmptyConcept(),
        "Retinopatía diabética": createEmptyConcept(),
        "Con razón albúmina creatinina (RAC), vigente (HTA)": createEmptyConcept(),
        "Con velocidad de filtración glomerular estimada (VFGE) vigente (HTA)": createEmptyConcept(),
        "Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente (HTA)": createEmptyConcept(),
        "Con presión arterial igual o mayor 160/100 MMHG": createEmptyConcept(),
        "Con diagnóstico de enfermedad renal crónica (HTA)": createEmptyConcept(),
        "Protocolo Hearts": createEmptyConcept(),
        "Sobrepeso: IMC entre 25 y 29.9 <65 años": createEmptyConcept(),
        "Sobrepeso: IMC entre 28 y 31.9 >65 años": createEmptyConcept(),
        "Obesidad: IMC igual o Mayor a 30KG/M2 <65 años": createEmptyConcept(),
        "Obesidad: IMC igual o Mayor a 32KG/M2 >65 años": createEmptyConcept(),
        "Personas en actividad física salud cardiovascular": createEmptyConcept(),
        "Fumador actual (TOTAL)": createEmptyConcept(),
        "Sin enfermedad renal (S/ERC)": createEmptyConcept(),
        "Etapa G1": createEmptyConcept(),
        "Etapa G2": createEmptyConcept(),
        "Etapa G3a": createEmptyConcept(),
        "Etapa G3b": createEmptyConcept(),
        "Etapa G4": createEmptyConcept(),
        "Etapa G5": createEmptyConcept(),
        "Desconoce si tiene ERC": createEmptyConcept(),
        "TOTAL ERC": createEmptyConcept(),
      },
    },
  };
};

const normalizeStr = (val: any): string => {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
};

const isConditionTrue = (value: any, textToMatch: string): boolean => {
    if (value === true) return true;
    if (value === undefined || value === null || value === false) return false;
    const normalizedValue = normalizeStr(value);
    if (normalizedValue === 'si' || normalizedValue === 'sí') return true;
    if (normalizedValue === 'no') return false;
    return normalizedValue === normalizeStr(textToMatch);
};


export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createReportSections();
  const today = new Date();

  // FILTRAR SOLO PACIENTES ACTIVOS PARA EL REPORTE
  const activePatients = patients.filter(p => p.status !== 'Inactivo');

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

    const isDiabetic = p.comorbidities?.includes('Diabetes');
    const isHypertensive = p.comorbidities?.includes('Hipertensión');
    const isDislipidemic = p.comorbidities?.includes('Dislipidemia');
    
    // El riesgo ya viene normalizado en p.riskLevel
    const rcv = p.riskLevel;

    // --- SECCIÓN A ---
    const secA = data.sections.A;
    inc(secA, "NUMERO DE PERSONAS EN PSCV", ageGroup, gender);
    if (rcv === "Bajo") inc(secA, "Bajo", ageGroup, gender);
    if (rcv === "Moderado") inc(secA, "Moderado", ageGroup, gender);
    if (rcv === "Alto") inc(secA, "Alto", ageGroup, gender);
    
    if (isHypertensive) inc(secA, "Hipertensión Arterial", ageGroup, gender);
    if (isDiabetic) inc(secA, "Diabetes Mellitus tipo 2", ageGroup, gender);
    if (isDislipidemic) inc(secA, "Dislipidemia", ageGroup, gender);

    // --- SECCIÓN B (Muestreo simplificado basado en campos calculados) ---
    const secB = data.sections.B;
    if (p.compensationHTA?.status === 'Compensado') {
        if (age && age < 80) inc(secB, "PA < 140/90 mmHg", ageGroup, gender);
        if (age && age >= 80) inc(secB, "PA < 150/90 mmHg", ageGroup, gender);
    }
    if (p.compensationDM2?.status === 'Compensado') {
        if (age && age < 80) inc(secB, "HbA1C<7%", ageGroup, gender);
        if (age && age >= 80) inc(secB, "HbA1C<8%", ageGroup, gender);
    }
    
    // --- SECCIÓN C ---
    const secC = data.sections.C;
    if (p.lastImc && age) {
        if (age < 65) {
            if (p.lastImc >= 25 && p.lastImc < 30) inc(secC, "Sobrepeso: IMC entre 25 y 29.9 <65 años", ageGroup, gender);
            if (p.lastImc >= 30) inc(secC, "Obesidad: IMC igual o Mayor a 30KG/M2 <65 años", ageGroup, gender);
        } else {
            if (p.lastImc >= 28 && p.lastImc < 32) inc(secC, "Sobrepeso: IMC entre 28 y 31.9 >65 años", ageGroup, gender);
            if (p.lastImc >= 32) inc(secC, "Obesidad: IMC igual o Mayor a 32KG/M2 >65 años", ageGroup, gender);
        }
    }
  }

  return data;
};
