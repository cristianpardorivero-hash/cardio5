
import type { Patient } from "@/lib/types";

export const ageGroups = [
  "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", 
  "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80+",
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
        "Patología: Diabetes Mellitus": createEmptyConcept(),
        "Patología: Dislipidemia": createEmptyConcept(),
        "Patología: Tabaquismo ≥ 55 años": createEmptyConcept(),
        "Antec: Infarto Agudo al Miocardio (IAM)": createEmptyConcept(),
        "Antec: Ataque Cerebro Vascular (ACV)": createEmptyConcept(),
        "Antec: Enfermedad Arterial Periférica o Insuficiencia Cardíaca": createEmptyConcept(),
        "Enfermedad renal crónica (etapas G1-G5)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G1)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G2)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G3a)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G3b)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G4)": createEmptyConcept(),
        "Enfermedad renal crónica (Etapa G5)": createEmptyConcept(),
        "Enfermedad renal crónica (Sin clasificar)": createEmptyConcept(),
        "Enfermedad renal crónica (No evaluado)": createEmptyConcept(),
        "Enfermedad renal crónica (Total Evaluados)": createEmptyConcept(),
    };
     const conceptsB = {
        "HTA: PA < 140/90 mmHg (<80a)": createEmptyConcept(),
        "HTA: PA < 150/90 mmHg (≥80a)": createEmptyConcept(),
        "DM: HbA1C < 7% (<80a)": createEmptyConcept(),
        "DM: HbA1C < 8% (≥80a)": createEmptyConcept(),
        "DM: HbA1c < 7%, PA < 140/90 y LDL < 100": createEmptyConcept(),
        "RCV Alto: Colesterol LDL < 100 mg/dL": createEmptyConcept(),
        "Antec. ECV: Tto. Antiagregantes plaquetarios (sin IAM/ACV)": createEmptyConcept(),
        "Antec. ECV: Tto. Estatina (sin IAM/ACV)": createEmptyConcept(),
        "Antec. ECV: Fumador actual (sin IAM/ACV)": createEmptyConcept(),
        "Antec. IAM: Tto. Antiagregantes plaquetarios": createEmptyConcept(),
        "Antec. IAM: Tto. Estatina": createEmptyConcept(),
        "Antec. IAM: Fumador actual": createEmptyConcept(),
        "Antec. ACV: Tto. Antiagregantes plaquetarios": createEmptyConcept(),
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
        "DM: Con ERC (G3b-G5) y tto. IECA/ARA II": createEmptyConcept(),
        "DM: Con examen de colesterol LDL vigente": createEmptyConcept(),
        "DM: Con hipoglicemias recurrentes": createEmptyConcept(),
        "DM: Riesgo Pie Bajo": createEmptyConcept(),
        "DM: Riesgo Pie Moderado": createEmptyConcept(),
        "DM: Riesgo Pie Alto": createEmptyConcept(),
        "DM: Riesgo Pie Máximo": createEmptyConcept(),
        "DM: Con Amputación": createEmptyConcept(),
        "DM: Con HTA": createEmptyConcept(),
        "DM: Con Nefropatía": createEmptyConcept(),
        "DM: Con Retinopatía": createEmptyConcept(),
        "DM: Con ACV": createEmptyConcept(),
        "DM: Con IAM": createEmptyConcept(),
        "HTA: Con RAC vigente": createEmptyConcept(),
        "HTA: Con VFG vigente": createEmptyConcept(),
        "HTA: Con VFG y RAC vigentes": createEmptyConcept(),
        "HTA: Con PA >= 160/100 mmHg": createEmptyConcept(),
        "HTA: Con ERC (G1-G5) y RAC vigente": createEmptyConcept(),
        "HTA: Protocolo Hearts": createEmptyConcept(),
        "Todos: Sobrepeso (<65a)": createEmptyConcept(),
        "Todos: Sobrepeso (≥65a)": createEmptyConcept(),
        "Todos: Obesidad (<65a)": createEmptyConcept(),
        "Todos: Obesidad (≥65a)": createEmptyConcept(),
        "Todos: En actividad física (no sedentario)": createEmptyConcept(),
        "Todos: Fumador actual": createEmptyConcept(),
    };

    return { sections: { A: conceptsA, B: conceptsB, C: conceptsC } };
};

const parseDate = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return val;
    
    // Asumimos formato dd/mm/yyyy que viene de la importación
    const parts = String(val).split('/');
    if (parts.length === 3) {
        const d = new Date(+parts[2], +parts[1] - 1, +parts[0]);
        if (!isNaN(d.getTime())) return d;
    }
    
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
}

export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createEmptyReport();
  const today = new Date();

  const increment = (concept: ConceptData, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    concept.total[gender]++;
    concept.byAge[ageGroup][gender]++;
  };

  for (const p of patients) {
    const age = p.edadAnos;
    const ageGroup = getAgeGroup(age);
    if (!ageGroup) continue;

    const gender = p.sexo === "Masculino" ? "hombres" : "mujeres";
    
    // --- Flags & Values ---
    const isDiabetic = p.diabetes === true;
    const isHypertensive = p.hipertension === true;
    const isSmoker = p.tabaquismo === true;
    const hasIAM = p.antecedentesInfarto === true;
    const hasACV = p.accidenteCerebroVascularIsquemico === true || p.accidenteCerebroVascularHemorragico === true;
    const hasEAP = p.enfermedadArterialPeriferica === true;
    const hasIC = p.insuficienciaCardiaca === true;
    
    const fRAC = parseDate(p.fechaUltimoRAC);
    const isRacVigente = fRAC && (today.getTime() - fRAC.getTime()) / 864e5 <= 365;

    const fCtrl = parseDate(p.fechaControl);
    const isVfgVigente = fCtrl && p.velocidadFiltracionGlomerular !== null && p.velocidadFiltracionGlomerular !== undefined;

    const fECG = parseDate(p.fechaUltimoElectrocardiograma);
    const isEcgVigente = fECG && (today.getTime() - fECG.getTime()) / 864e5 <= 365;

    const isFondoOjoVigente = p.vigenciaFondoOjo?.toLowerCase().trim() === 'vigente';
    
    const paCompensated = (p.presionSistolica ?? 1000) < 140 && (p.presionDiastolica ?? 1000) < 90;
    const paCompensated80plus = (p.presionSistolica ?? 1000) < 150 && (p.presionDiastolica ?? 1000) < 90;
    const hba1cCompensated = (p.resultadoHemoglobinaGlicosilada ?? 100) < 7;
    const hba1cCompensated80plus = (p.resultadoHemoglobinaGlicosilada ?? 100) < 8;
    const ldlCompensated100 = (p.colesterolLDL ?? 1000) < 100;
    
    const pautaERC = (p.pautaDeteccionEnfermedadRenalCronica || '').toLowerCase();
    const isErcAdvanced = pautaERC.includes('g3b') || pautaERC.includes('g4') || pautaERC.includes('g5');

    // --- SECCIÓN A ---
    const secA = data.sections.A;
    increment(secA["NUMERO DE PERSONAS EN PSCV"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Bajo") increment(secA["Clasificación Riesgo Cardiovascular: Bajo"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Medio") increment(secA["Clasificación Riesgo Cardiovascular: Moderado"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Alto") increment(secA["Clasificación Riesgo Cardiovascular: Alto"], ageGroup, gender);
    if (isHypertensive) increment(secA["Patología: Hipertensión Arterial"], ageGroup, gender);
    if (isDiabetic) increment(secA["Patología: Diabetes Mellitus"], ageGroup, gender);
    if (p.dislipidemia) increment(secA["Patología: Dislipidemia"], ageGroup, gender);
    if (isSmoker && age && age >= 55) increment(secA["Patología: Tabaquismo ≥ 55 años"], ageGroup, gender);
    if (hasIAM) increment(secA["Antec: Infarto Agudo al Miocardio (IAM)"], ageGroup, gender);
    if (hasACV) increment(secA["Antec: Ataque Cerebro Vascular (ACV)"], ageGroup, gender);
    if (hasEAP || hasIC) increment(secA["Antec: Enfermedad Arterial Periférica o Insuficiencia Cardíaca"], ageGroup, gender);

    if (pautaERC && pautaERC !== 'no evaluado') {
        increment(secA["Enfermedad renal crónica (Total Evaluados)"], ageGroup, gender);
        if (pautaERC.includes('g1')) increment(secA["Enfermedad renal crónica (Etapa G1)"], ageGroup, gender);
        if (pautaERC.includes('g2')) increment(secA["Enfermedad renal crónica (Etapa G2)"], ageGroup, gender);
        if (pautaERC.includes('g3a')) increment(secA["Enfermedad renal crónica (Etapa G3a)"], ageGroup, gender);
        if (pautaERC.includes('g3b')) increment(secA["Enfermedad renal crónica (Etapa G3b)"], ageGroup, gender);
        if (pautaERC.includes('g4')) increment(secA["Enfermedad renal crónica (Etapa G4)"], ageGroup, gender);
        if (pautaERC.includes('g5')) increment(secA["Enfermedad renal crónica (Etapa G5)"], ageGroup, gender);
        if (pautaERC.includes('sin enfermedad')) increment(secA["Enfermedad renal crónica (Sin clasificar)"], ageGroup, gender);
    } else {
        increment(secA["Enfermedad renal crónica (No evaluado)"], ageGroup, gender);
    }
    if (p.nefropatia) increment(secA["Enfermedad renal crónica (etapas G1-G5)"], ageGroup, gender);


    // --- SECCIÓN B ---
    const secB = data.sections.B;
    const hasECV = p.antecEnfCardioVascularAterosclerotica;
    const noIAMniACV = !hasIAM && !hasACV;
    
    if (isHypertensive && age && age < 80 && paCompensated) increment(secB["HTA: PA < 140/90 mmHg (<80a)"], ageGroup, gender);
    if (isHypertensive && age && age >= 80 && paCompensated80plus) increment(secB["HTA: PA < 150/90 mmHg (≥80a)"], ageGroup, gender);
    if (isDiabetic && age && age < 80 && hba1cCompensated) increment(secB["DM: HbA1C < 7% (<80a)"], ageGroup, gender);
    if (isDiabetic && age && age >= 80 && hba1cCompensated80plus) increment(secB["DM: HbA1C < 8% (≥80a)"], ageGroup, gender);
    if (isDiabetic && hba1cCompensated && paCompensated && ldlCompensated100) increment(secB["DM: HbA1c < 7%, PA < 140/90 y LDL < 100"], ageGroup, gender);
    if (p.riesgoCardiovascular === "Alto" && ldlCompensated100) increment(secB["RCV Alto: Colesterol LDL < 100 mg/dL"], ageGroup, gender);

    if (hasECV && noIAMniACV && p.acidoAcetilsalicilico) increment(secB["Antec. ECV: Tto. Antiagregantes plaquetarios (sin IAM/ACV)"], ageGroup, gender);
    if (hasECV && noIAMniACV && p.estatina) increment(secB["Antec. ECV: Tto. Estatina (sin IAM/ACV)"], ageGroup, gender);
    if (hasECV && noIAMniACV && isSmoker) increment(secB["Antec. ECV: Fumador actual (sin IAM/ACV)"], ageGroup, gender);

    if (hasIAM && p.acidoAcetilsalicilico) increment(secB["Antec. IAM: Tto. Antiagregantes plaquetarios"], ageGroup, gender);
    if (hasIAM && p.estatina) increment(secB["Antec. IAM: Tto. Estatina"], ageGroup, gender);
    if (hasIAM && isSmoker) increment(secB["Antec. IAM: Fumador actual"], ageGroup, gender);

    if (hasACV && p.acidoAcetilsalicilico) increment(secB["Antec. ACV: Tto. Antiagregantes plaquetarios"], ageGroup, gender);
    if (hasACV && p.estatina) increment(secB["Antec. ACV: Tto. Estatina"], ageGroup, gender);
    if (hasACV && isSmoker) increment(secB["Antec. ACV: Fumador actual"], ageGroup, gender);

    // --- SECCIÓN C ---
    const secC = data.sections.C;
    if (isDiabetic) {
        if (isRacVigente) increment(secC["DM: Con RAC vigente"], ageGroup, gender);
        if (isVfgVigente) increment(secC["DM: Con VFG vigente"], ageGroup, gender);
        if (isRacVigente && isVfgVigente) increment(secC["DM: Con VFG y RAC vigentes"], ageGroup, gender);
        if (isFondoOjoVigente) increment(secC["DM: Con fondo de ojo vigente"], ageGroup, gender);
        if (p.neuropatiaDiabeticaSensitiva === true) increment(secC["DM: Con atención podológica vigente"], ageGroup, gender);
        if (isEcgVigente) increment(secC["DM: Con ECG vigente"], ageGroup, gender);
        if (p.insulina) increment(secC["DM: En tratamiento con insulina"], ageGroup, gender);
        if (p.insulina && hba1cCompensated) increment(secC["DM: Insulina y meta HbA1c"], ageGroup, gender);
        if ((p.resultadoHemoglobinaGlicosilada ?? 0) >= 9) increment(secC["DM: Con HBA1C >= 9 %"], ageGroup, gender);
        if (isSmoker) increment(secC["DM: Fumador actual"], ageGroup, gender);
        if (isErcAdvanced && p.enalaprilLosartan) increment(secC["DM: Con ERC (G3b-G5) y tto. IECA/ARA II"], ageGroup, gender);
        if (p.colesterolLDL !== undefined && p.colesterolLDL !== null) increment(secC["DM: Con examen de colesterol LDL vigente"], ageGroup, gender);
        if (p.hipoglicemiaEpisodios) increment(secC["DM: Con hipoglicemias recurrentes"], ageGroup, gender);
        if (p.pacienteAmputadoPieDiabetico) increment(secC["DM: Con Amputación"], ageGroup, gender);
        if (isHypertensive) increment(secC["DM: Con HTA"], ageGroup, gender);
        if (p.nefropatia) increment(secC["DM: Con Nefropatía"], ageGroup, gender);
        if (p.retinopatiaDiabetica) increment(secC["DM: Con Retinopatía"], ageGroup, gender);
        if (hasACV) increment(secC["DM: Con ACV"], ageGroup, gender);
        if (hasIAM) increment(secC["DM: Con IAM"], ageGroup, gender);
    }
    if (isHypertensive) {
        if (isRacVigente) increment(secC["HTA: Con RAC vigente"], ageGroup, gender);
        if (isVfgVigente) increment(secC["HTA: Con VFG vigente"], ageGroup, gender);
        if (isRacVigente && isVfgVigente) increment(secC["HTA: Con VFG y RAC vigentes"], ageGroup, gender);
        if ((p.presionSistolica ?? 0) >= 160 || (p.presionDiastolica ?? 0) >= 100) increment(secC["HTA: Con PA >= 160/100 mmHg"], ageGroup, gender);
        if (p.nefropatia && isRacVigente) increment(secC["HTA: Con ERC (G1-G5) y RAC vigente"], ageGroup, gender);
        if (p.usandoProtocoloHearts) increment(secC["HTA: Protocolo Hearts"], ageGroup, gender);
    }

    if (age) {
        const imc = p.imc ?? 0;
        if (age < 65) {
            if (imc >= 25 && imc < 30) increment(secC["Todos: Sobrepeso (<65a)"], ageGroup, gender);
            if (imc >= 30) increment(secC["Todos: Obesidad (<65a)"], ageGroup, gender);
        } else {
            if (imc >= 28 && imc < 32) increment(secC["Todos: Sobrepeso (≥65a)"], ageGroup, gender);
            if (imc >= 32) increment(secC["Todos: Obesidad (≥65a)"], ageGroup, gender);
        }
    }

    if (p.sedentarismo === false) increment(secC["Todos: En actividad física (no sedentario)"], ageGroup, gender);
    if (isSmoker) increment(secC["Todos: Fumador actual"], ageGroup, gender);
  }

  return data;
};

    