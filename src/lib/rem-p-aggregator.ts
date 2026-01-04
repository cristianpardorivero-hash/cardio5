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
  if (age === null || age === undefined) return null;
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

const createEmptyReport = (): RemPData => {
    const conceptsA = {
        "NUMERO DE PERSONAS EN PSCV": createEmptyConcept(),
        "Clasificación Riesgo Cardiovascular: Bajo": createEmptyConcept(),
        "Clasificación Riesgo Cardiovascular: Moderado": createEmptyConcept(),
        "Clasificación Riesgo Cardiovascular: Alto": createEmptyConcept(),
        "Patología: Hipertensión Arterial": createEmptyConcept(),
        "Patología: Diabetes Mellitus tipo 2": createEmptyConcept(),
        "Patología: Dislipidemia": createEmptyConcept(),
        "Patología: Tabaquismo ≥ 55 años": createEmptyConcept(),
        "Antec: Infarto Agudo al Miocardio (IAM)": createEmptyConcept(),
        "Antec: Ataque Cerebro Vascular (ACV)": createEmptyConcept(),
        "Antec: Otras Enfermedades Cardiovasculares": createEmptyConcept(),
        "Enfermedad renal crónica (etapas 1 a 5)": createEmptyConcept(),
    };
     const conceptsB = {
        "HTA: PA < 140/90 mmHg": createEmptyConcept(),
        "HTA: PA < 150/90 mmHg (>79a)": createEmptyConcept(),
        "DM: HbA1C < 7%": createEmptyConcept(),
        "DM: HbA1C < 8% (>79a)": createEmptyConcept(),
        "RCV Alto: Colesterol LDL < 70 mg/dL": createEmptyConcept(),
        "Antec. ECV: Tto. Antiagregantes": createEmptyConcept(),
        "Antec. ECV: Tto. Estatina": createEmptyConcept(),
        "Antec. ECV: Fumador actual": createEmptyConcept(),
        "Antec. IAM: Tto. Antiagregantes": createEmptyConcept(),
        "Antec. IAM: Tto. Estatina": createEmptyConcept(),
        "Antec. IAM: Fumador actual": createEmptyConcept(),
        "Antec. ACV: Tto. Antiagregantes": createEmptyConcept(),
        "Antec. ACV: Tto. Estatina": createEmptyConcept(),
        "Antec. ACV: Fumador actual": createEmptyConcept(),
    };
    const conceptsC = {
        "DM: Con RAC vigente": createEmptyConcept(),
        "DM: Con VFG vigente": createEmptyConcept(),
        "DM: Con VFG y RAC vigentes": createEmptyConcept(),
        "DM: Con fondo de ojo vigente": createEmptyConcept(),
        "DM: Con atención podológica vigente": createEmptyConcept(),
        "DM: Con ECG vigente": createEmptyConcept(),
        "DM: En tratamiento con insulina": createEmptyConcept(),
        "DM: Insulina y meta HbA1c": createEmptyConcept(),
        "DM: Con HBA1C >= 9 %": createEmptyConcept(),
        "DM: Fumador actual": createEmptyConcept(),
        "DM: Con ERC y tto. IECA/ARA II": createEmptyConcept(),
        "DM: Con examen de colesterol LDL vigente": createEmptyConcept(),
        "DM: Con hipoglicemias recurrentes": createEmptyConcept(),
        "HTA: Con RAC vigente": createEmptyConcept(),
        "HTA: Con VFG vigente": createEmptyConcept(),
        "HTA: Con VFG y RAC vigentes": createEmptyConcept(),
        "HTA: Con PA >= 160/100 mmHg": createEmptyConcept(),
        "HTA: Con diagnóstico de ERC": createEmptyConcept(),
        "HTA: Protocolo Hearts": createEmptyConcept(),
        "Todos: Sobrepeso (<65a)": createEmptyConcept(),
        "Todos: Sobrepeso (>65a)": createEmptyConcept(),
        "Todos: Obesidad (<65a)": createEmptyConcept(),
        "Todos: Obesidad (>65a)": createEmptyConcept(),
        "Todos: En actividad física": createEmptyConcept(),
        "Todos: Fumador actual": createEmptyConcept(),
    };

    return {
        sections: {
            A: conceptsA,
            B: conceptsB,
            C: conceptsC
        }
    };
};

export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createEmptyReport();

  const increment = (concept: ConceptData, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    concept.total[gender]++;
    concept.byAge[ageGroup][gender]++;
  };

  for (const p of patients) {
    const age = p.edadAnos;
    const ageGroup = getAgeGroup(age);
    if (!ageGroup) continue;

    const gender = p.sexo === "Masculino" ? "hombres" : "mujeres";
    
    // --- SECCIÓN A ---
    const secA = data.sections.A;
    increment(secA["NUMERO DE PERSONAS EN PSCV"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Bajo") increment(secA["Clasificación Riesgo Cardiovascular: Bajo"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Medio") increment(secA["Clasificación Riesgo Cardiovascular: Moderado"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Alto") increment(secA["Clasificación Riesgo Cardiovascular: Alto"], ageGroup, gender);
    if (p.hipertension) increment(secA["Patología: Hipertensión Arterial"], ageGroup, gender);
    if (p.diabetes) increment(secA["Patología: Diabetes Mellitus tipo 2"], ageGroup, gender);
    if (p.dislipidemia) increment(secA["Patología: Dislipidemia"], ageGroup, gender);
    if (p.tabaquismo && age && age >= 55) increment(secA["Patología: Tabaquismo ≥ 55 años"], ageGroup, gender);
    if (p.antecedentesInfarto) increment(secA["Antec: Infarto Agudo al Miocardio (IAM)"], ageGroup, gender);
    const isACV = p.accidenteCerebroVascularIsquemico || p.accidenteCerebroVascularHemorragico;
    if (isACV) increment(secA["Antec: Ataque Cerebro Vascular (ACV)"], ageGroup, gender);
    if (p.antecEnfCardioVascularAterosclerotica) increment(secA["Antec: Otras Enfermedades Cardiovasculares"], ageGroup, gender);
    if (p.nefropatia) increment(secA["Enfermedad renal crónica (etapas 1 a 5)"], ageGroup, gender);

    // --- SECCIÓN B ---
    const secB = data.sections.B;
    const isPACompensated = (p.presionSistolica ?? 1000) < 140 && (p.presionDiastolica ?? 1000) < 90;
    const isPACompensatedAdultoMayor = (p.presionSistolica ?? 1000) < 150 && (p.presionDiastolica ?? 1000) < 90;
    const isHbA1cCompensated = (p.resultadoHemoglobinaGlicosilada ?? 100) < 7;
    const isHbA1cCompensatedAdultoMayor = (p.resultadoHemoglobinaGlicosilada ?? 100) < 8;
    const isLDL70 = (p.colesterolLDL ?? 1000) < 70;
    
    if (p.hipertension && isPACompensated) increment(secB["HTA: PA < 140/90 mmHg"], ageGroup, gender);
    if (p.hipertension && age && age > 79 && isPACompensatedAdultoMayor) increment(secB["HTA: PA < 150/90 mmHg (>79a)"], ageGroup, gender);
    if (p.diabetes && isHbA1cCompensated) increment(secB["DM: HbA1C < 7%"], ageGroup, gender);
    if (p.diabetes && age && age > 79 && isHbA1cCompensatedAdultoMayor) increment(secB["DM: HbA1C < 8% (>79a)"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Alto" && isLDL70) increment(secB["RCV Alto: Colesterol LDL < 70 mg/dL"], ageGroup, gender);
    
    const hasECV = p.antecEnfCardioVascularAterosclerotica;
    const isAntiagregante = p.acidoAcetilsalicilico;
    const isEstatina = p.estatina;

    if (hasECV && isAntiagregante) increment(secB["Antec. ECV: Tto. Antiagregantes"], ageGroup, gender);
    if (hasECV && isEstatina) increment(secB["Antec. ECV: Tto. Estatina"], ageGroup, gender);
    if (hasECV && p.tabaquismo) increment(secB["Antec. ECV: Fumador actual"], ageGroup, gender);

    if (p.antecedentesInfarto && isAntiagregante) increment(secB["Antec. IAM: Tto. Antiagregantes"], ageGroup, gender);
    if (p.antecedentesInfarto && isEstatina) increment(secB["Antec. IAM: Tto. Estatina"], ageGroup, gender);
    if (p.antecedentesInfarto && p.tabaquismo) increment(secB["Antec. IAM: Fumador actual"], ageGroup, gender);

    if (isACV && isAntiagregante) increment(secB["Antec. ACV: Tto. Antiagregantes"], ageGroup, gender);
    if (isACV && isEstatina) increment(secB["Antec. ACV: Tto. Estatina"], ageGroup, gender);
    if (isACV && p.tabaquismo) increment(secB["Antec. ACV: Fumador actual"], ageGroup, gender);

    // --- SECCIÓN C ---
    const secC = data.sections.C;
    if (p.diabetes) {
        if (p.razonAlbuminaCreatinina) increment(secC["DM: Con RAC vigente"], ageGroup, gender);
        if (p.velocidadFiltracionGlomerular) increment(secC["DM: Con VFG vigente"], ageGroup, gender);
        if (p.razonAlbuminaCreatinina && p.velocidadFiltracionGlomerular) increment(secC["DM: Con VFG y RAC vigentes"], ageGroup, gender);
        if (p.vigenciaFondoOjo) increment(secC["DM: Con fondo de ojo vigente"], ageGroup, gender);
        if (p.neuropatiaDiabeticaSensitiva) increment(secC["DM: Con atención podológica vigente"], ageGroup, gender);
        if (p.fechaUltimoElectrocardiograma) increment(secC["DM: Con ECG vigente"], ageGroup, gender);
        if (p.insulina) increment(secC["DM: En tratamiento con insulina"], ageGroup, gender);
        if (p.insulina && ((age ?? 0) <= 79 ? isHbA1cCompensated : isHbA1cCompensatedAdultoMayor)) increment(secC["DM: Insulina y meta HbA1c"], ageGroup, gender);
        if ((p.resultadoHemoglobinaGlicosilada ?? 0) >= 9) increment(secC["DM: Con HBA1C >= 9 %"], ageGroup, gender);
        if (p.tabaquismo) increment(secC["DM: Fumador actual"], ageGroup, gender);
        const hasERC = p.nefropatia;
        const isIECA = p.enalaprilLosartan;
        if (hasERC && isIECA) increment(secC["DM: Con ERC y tto. IECA/ARA II"], ageGroup, gender);
        if (p.colesterolLDL) increment(secC["DM: Con examen de colesterol LDL vigente"], ageGroup, gender);
        if (p.hipoglicemiaEpisodios) increment(secC["DM: Con hipoglicemias recurrentes"], ageGroup, gender);
    }
    if (p.hipertension) {
        if (p.razonAlbuminaCreatinina) increment(secC["HTA: Con RAC vigente"], ageGroup, gender);
        if (p.velocidadFiltracionGlomerular) increment(secC["HTA: Con VFG vigente"], ageGroup, gender);
        if (p.razonAlbuminaCreatinina && p.velocidadFiltracionGlomerular) increment(secC["HTA: Con VFG y RAC vigentes"], ageGroup, gender);
        if ((p.presionSistolica ?? 0) >= 160 || (p.presionDiastolica ?? 0) >= 100) increment(secC["HTA: Con PA >= 160/100 mmHg"], ageGroup, gender);
        if (p.nefropatia) increment(secC["HTA: Con diagnóstico de ERC"], ageGroup, gender);
        if (p.usandoProtocoloHearts) increment(secC["HTA: Protocolo Hearts"], ageGroup, gender);
    }
    const isSobrepeso = (p.imc ?? 0) >= 25 && (p.imc ?? 0) < 30;
    const isObesidad = (p.imc ?? 0) >= 30;
    if ((age ?? 100) < 65) {
        if (isSobrepeso) increment(secC["Todos: Sobrepeso (<65a)"], ageGroup, gender);
        if (isObesidad) increment(secC["Todos: Obesidad (<65a)"], ageGroup, gender);
    } else {
        if (isSobrepeso) increment(secC["Todos: Sobrepeso (>65a)"], ageGroup, gender);
        if (isObesidad) increment(secC["Todos: Obesidad (>65a)"], ageGroup, gender);
    }
    if (!p.sedentarismo) increment(secC["Todos: En actividad física"], ageGroup, gender);
    if (p.tabaquismo) increment(secC["Todos: Fumador actual"], ageGroup, gender);
  }

  return data;
};
