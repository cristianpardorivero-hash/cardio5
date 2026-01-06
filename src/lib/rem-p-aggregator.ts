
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
                "Clasificación del Riesgo Cardiovascular": createEmptyConcept(),
                "Bajo": createEmptyConcept(),
                "Moderado": createEmptyConcept(),
                "Alto": createEmptyConcept(),
                "Personas bajo control según patología y factores de riesgo (existencia)": createEmptyConcept(),
                "Hipertensión Arterial": createEmptyConcept(),
                "Diabetes Mellitus tipo 2": createEmptyConcept(),
                "Dislipidemia": createEmptyConcept(),
                "Tabaquismo ≥ 55 años": createEmptyConcept(),
                "Antecedentes de Infarto Agudo al Miocardio (IAM)": createEmptyConcept(),
                "Antecedentes de Ataque Cerebro Vascular (ACV)": createEmptyConcept(),
                "Antecedentes de otras Enfermedades Cardiovasculares ECV (excepto IAM y ACV)": createEmptyConcept(),
                "Enfermedad renal crónica (etapas 1 a 5)": createEmptyConcept(),
            },
            B: {
                "Personas Bajo Control por Hipertensión": createEmptyConcept(),
                "PA < 140/90 mmHg": createEmptyConcept(),
                "PA < 150/90 mmHg": createEmptyConcept(),
                "Personas Bajo Control por Diabetes Mellitus": createEmptyConcept(),
                "HbA1C<7%": createEmptyConcept(),
                "HbA1C<8%": createEmptyConcept(),
                "HbA1C<7% - PA < 140/90mmHg y Colesterol LDL < 100 mg/dl": createEmptyConcept(), 
                "Personas con RCV alto": createEmptyConcept(),
                "Colesterol LDL < 100 mg/dL": createEmptyConcept(), 
                "Personas bajo control con antecedentes enfermedad cardiovascular (ECV), excepto IAM y ACV": createEmptyConcept(),
                "En tratamiento con Antiagregantes plaquetarios": createEmptyConcept(),
                "En tratamiento con Estatina": createEmptyConcept(),
                "Fumador actual": createEmptyConcept(),
                "Personas bajo control con antecedentes de Infarto agudo al miocardio (IAM)": createEmptyConcept(),
                "En tratamiento con Antiagregantes plaquetarios (IAM)": createEmptyConcept(),
                "En tratamiento con Estatina (IAM)": createEmptyConcept(),
                "Fumador actual (IAM)": createEmptyConcept(),
                "Personas bajo control con Antecedentes de Ataque Cerebrovascular (ACV)": createEmptyConcept(),
                "En tratamiento con Antiagregantes plaquetarios (ACV)": createEmptyConcept(),
                "En tratamiento con Estatina (ACV)": createEmptyConcept(),
                "Fumador actual (ACV)": createEmptyConcept(),
            },
            C: {
                "PERSONAS CON DIABETES EN PSCV": createEmptyConcept(),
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
                "Con *evaluación vigente del pie según pauta de estimación del riesgo de ulceración en personas con diabetes": createEmptyConcept(),
                "Riesgo bajo": createEmptyConcept(),
                "Riesgo moderado": createEmptyConcept(),
                "Riesgo alto": createEmptyConcept(),
                "Riesgo máximo": createEmptyConcept(),
                "Con úlceras activas de pie diabético tratadas con curación": createEmptyConcept(),
                "Curación Convencional": createEmptyConcept(),
                "Curación Avanzada": createEmptyConcept(),
                "Con ayuda técnica de descarga": createEmptyConcept(),
                "Con amputación por pie diabético": createEmptyConcept(),
                "Con diagnóstico asociado de hipertensión arterial": createEmptyConcept(),
                "Con diagnóstico de enfermedad renal crónica": createEmptyConcept(),
                "Antecedente de ataque cerebro vascular": createEmptyConcept(),
                "Antecedentes de infarto agudo al miocardio": createEmptyConcept(),
                "Retinopatía diabética": createEmptyConcept(),
                "PERSONAS CON HIPERTENSION EN PSCV": createEmptyConcept(),
                "Con razón albúmina creatinina (RAC), vigente (HTA)": createEmptyConcept(),
                "Con velocidad de filtración glomerular estimada (VFGE) vigente (HTA)": createEmptyConcept(),
                "Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente (HTA)": createEmptyConcept(),
                "Con presión arterial igual o mayor 160/100 MMHG": createEmptyConcept(),
                "Con diagnóstico de enfermedad renal crónica (HTA)": createEmptyConcept(),
                "Protocolo Hearts": createEmptyConcept(),
                "TODAS LAS PERSONAS EN PSCV": createEmptyConcept(),
                "Sobrepeso: IMC entre 25 y 29.9 <65 años": createEmptyConcept(),
                "Sobrepeso: IMC entre 28 y 31.9 >65 años": createEmptyConcept(),
                "Obesidad: IMC igual o Mayor a 30KG/M2 <65 años": createEmptyConcept(),
                "Obesidad: IMC igual o Mayor a 32KG/M2 >65 años": createEmptyConcept(),
                "Personas en actividad física salud cardiovascular": createEmptyConcept(),
                "Fumador actual (TOTAL)": createEmptyConcept(),
                "Enfermedad Renal Crónica (ERC)": createEmptyConcept(),
                "Sin enfermedad renal (S/ERC)": createEmptyConcept(),
                "Etapa G1": createEmptyConcept(),
                "Etapa G2": createEmptyConcept(),
                "Etapa G3a": createEmptyConcept(),
                "Etapa G3b": createEmptyConcept(),
                "Etapa G4": createEmptyConcept(),
                "Etapa G5": createEmptyConcept(),
                "Desconoce si tiene ERC": createEmptyConcept(),
                "TOTAL ERC": createEmptyConcept(),
            }
        }
    };
}


const parseDate = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return val;
    
    const s = String(val);
    if (!s) return null;

    let parts = s.split('/');
    if (parts.length === 3) {
        const d = new Date(+parts[2], +parts[1] - 1, +parts[0]);
        if (!isNaN(d.getTime())) return d;
    }
    parts = s.split('-');
     if (parts.length === 3) {
        const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
        if (!isNaN(d.getTime())) return d;
    }
    
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
}

const normalizeStr = (val: any): string => {
    return String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}


export const aggregateRemPData = (patients: Patient[]): RemPData => {
  const data = createReportSections();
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
    
    const isDiabetic = normalizeStr(p.diabetes) === 'diabetes';
    const isHypertensive = normalizeStr(p.hipertension) === 'hipertension';
    const isSmoker = normalizeStr(p.tabaquismo) === 'tabaquismo';
    const isDislipidemic = normalizeStr(p.dislipidemia) === 'dislipidemia';
    
    const hasIAM = normalizeStr(p.antecedentesInfarto) === 'antecedentes de infarto (iam)';
    const hasACV = normalizeStr(p.accidenteCerebroVascularIsquemico) === 'accidente cerebro vascular isquemico' || normalizeStr(p.accidenteCerebroVascularHemorragico) === 'accidente cerebro vascular hemorragico';

    const hasEAP = normalizeStr(p.enfermedadArterialPeriferica) === 'enfermedad arterial periferica (pulsos)';
    const hasIC = normalizeStr(p.insuficienciaCardiaca) === 'insuficiencia cardiaca';
    
    const hasOtherECV = normalizeStr(p.antecEnfCardioVascularAterosclerotica) === 'antec. enf. cardiovascular aterosclerotica' && !hasIAM && !hasACV;
    const hasNefropatia = normalizeStr(p.nefropatia) === 'nefropatia';
    const hasRetinopatia = normalizeStr(p.retinopatiaDiabetica) === 'retinopatia diabetica';
    const isAmputado = normalizeStr(p.pacienteAmputadoPieDiabetico) === 'paciente amputado pie diabetico';
    const hasHipoglicemia = normalizeStr(p.hipoglicemiaEpisodios) === 'si';
    const isProtocoloHearts = normalizeStr(p.usandoProtocoloHearts) === 'si';
    const hasAntiagregantes = normalizeStr(p.acidoAcetilsalicilico) === 'acido acetilsalicilico';
    const hasEstatinas = normalizeStr(p.estatina) === 'estatina';
    const hasEnalapril = normalizeStr(p.enalaprilLosartan) === 'enalapril, losartan';
    const hasInsulina = normalizeStr(p.insulina) === 'insulina';
    const isSedentario = normalizeStr(p.sedentarismo) === 'sedentarismo';
    
    const rcv = normalizeStr(p.riesgoCardiovascular);
    const pauta = normalizeStr(p.pautaDeteccionEnfermedadRenalCronica);

    const fRAC = parseDate(p.fechaUltimoRAC);
    const isRacVigente = fRAC && (today.getTime() - fRAC.getTime()) / (1000 * 3600 * 24) <= 365;
    
    const fCtrl = parseDate(p.fechaControl);
    const isVfgVigente = fCtrl && (p.velocidadFiltracionGlomerular != null);
    
    const fECG = parseDate(p.fechaUltimoElectrocardiograma);
    const isEcgVigente = fECG && (today.getTime() - fECG.getTime()) / (1000 * 3600 * 24) <= 365;

    const isFondoOjoVigente = normalizeStr(p.vigenciaFondoOjo) === 'vigente';
    
    const paCompensated = (p.presionSistolica ?? 1000) < 140 && (p.presionDiastolica ?? 1000) < 90;
    const paCompensated80plus = (p.presionSistolica ?? 1000) < 150 && (p.presionDiastolica ?? 1000) < 90;
    const hba1cCompensated7 = (p.resultadoHemoglobinaGlicosilada ?? 100) < 7;
    const hba1cCompensated8 = (p.resultadoHemoglobinaGlicosilada ?? 100) < 8;
    const hba1cOver9 = (p.resultadoHemoglobinaGlicosilada ?? 0) >= 9;
    const ldlCompensated100 = (p.colesterolLDL ?? 1000) < 100;
    
    const cat15 = hba1cCompensated7 && paCompensated && ldlCompensated100;
    const ercAv = pauta.includes('etapa g5') || pauta.includes('etapa g3b') || pauta.includes('etapa g4');
    
    // --- SECCIÓN A ---
    const secA = data.sections.A;
    increment(secA["NUMERO DE PERSONAS EN PSCV"], ageGroup, gender);
    if (rcv === "bajo") increment(secA["Bajo"], ageGroup, gender);
    if (rcv === "moderado" || rcv === "medio") increment(secA["Moderado"], ageGroup, gender);
    if (rcv === "alto") increment(secA["Alto"], ageGroup, gender);
    
    if (isHypertensive) increment(secA["Hipertensión Arterial"], ageGroup, gender);
    if (isDiabetic) increment(secA["Diabetes Mellitus tipo 2"], ageGroup, gender);
    if (isDislipidemic) increment(secA["Dislipidemia"], ageGroup, gender);
    if (isSmoker && age && age >= 55) increment(secA["Tabaquismo ≥ 55 años"], ageGroup, gender);
    if (hasIAM) increment(secA["Antecedentes de Infarto Agudo al Miocardio (IAM)"], ageGroup, gender);
    if (hasACV) increment(secA["Antecedentes de Ataque Cerebro Vascular (ACV)"], ageGroup, gender);
    
    if (hasEAP || hasIC) increment(secA["Antecedentes de otras Enfermedades Cardiovasculares ECV (excepto IAM y ACV)"], ageGroup, gender);
    if (pauta && !pauta.includes('sin enfermedad renal') && pauta !== 'no evaluado') increment(secA["Enfermedad renal crónica (etapas 1 a 5)"], ageGroup, gender);

    // --- SECCIÓN B ---
    const secB = data.sections.B;
    if (isHypertensive && age && age < 80 && paCompensated) increment(secB["PA < 140/90 mmHg"], ageGroup, gender);
    if (isHypertensive && age && age >= 80 && paCompensated80plus) increment(secB["PA < 150/90 mmHg"], ageGroup, gender);
    if (isDiabetic && age && age < 80 && hba1cCompensated7) increment(secB["HbA1C<7%"], ageGroup, gender);
    if (isDiabetic && age && age >= 80 && hba1cCompensated8) increment(secB["HbA1C<8%"], ageGroup, gender);
    if (isDiabetic && cat15) increment(secB["HbA1C<7% - PA < 140/90mmHg y Colesterol LDL < 100 mg/dl"], ageGroup, gender);
    if (rcv === 'alto' && ldlCompensated100) increment(secB["Colesterol LDL < 100 mg/dL"], ageGroup, gender);
    
    if (hasOtherECV) {
        if(hasAntiagregantes) increment(secB["En tratamiento con Antiagregantes plaquetarios"], ageGroup, gender);
        if(hasEstatinas) increment(secB["En tratamiento con Estatina"], ageGroup, gender);
        if(isSmoker) increment(secB["Fumador actual"], ageGroup, gender);
    }
    if (hasIAM) {
        if(hasAntiagregantes) increment(secB["En tratamiento con Antiagregantes plaquetarios (IAM)"], ageGroup, gender);
        if(hasEstatinas) increment(secB["En tratamiento con Estatina (IAM)"], ageGroup, gender);
        if(isSmoker) increment(secB["Fumador actual (IAM)"], ageGroup, gender);
    }
    if (hasACV) {
        if(hasAntiagregantes) increment(secB["En tratamiento con Antiagregantes plaquetarios (ACV)"], ageGroup, gender);
        if(hasEstatinas) increment(secB["En tratamiento con Estatina (ACV)"], ageGroup, gender);
        if(isSmoker) increment(secB["Fumador actual (ACV)"], ageGroup, gender);
    }

    // --- SECCIÓN C ---
    const secC = data.sections.C;
    if (isDiabetic) {
        if (isRacVigente) increment(secC["Con razón albúmina creatinina (RAC), vigente"], ageGroup, gender);
        if (isVfgVigente) increment(secC["Con velocidad de filtración glomerular estimada (VFG), vigente"], ageGroup, gender);
        if (isRacVigente && isVfgVigente) increment(secC["Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente"], ageGroup, gender);
        if (isFondoOjoVigente) increment(secC["Con fondo de ojo, vigente"], ageGroup, gender);
        if (isEcgVigente) increment(secC["Con ECG vigente"], ageGroup, gender);
        if (hasInsulina) increment(secC["En tratamiento con insulina"], ageGroup, gender);
        if (hasInsulina && hba1cCompensated7) increment(secC["En tratamiento con insulina que logra meta con HBA1C según edad"], ageGroup, gender); // Simplificado a <7
        if (hba1cOver9) increment(secC["Con HBA1C >= 9 %"], ageGroup, gender);
        if (isSmoker) increment(secC["Fumador actual (DM2)"], ageGroup, gender);
        if (ercAv && hasEnalapril) increment(secC["Con ERC (todas las etapas) y en tratamiento con IECA o ARA II"], ageGroup, gender);
        if (p.colesterolLDL != null) increment(secC["Con un examen de colesterol LDL vigente"], ageGroup, gender);
        if (hasHipoglicemia) increment(secC["Con hipoglicemias recurrentes"], ageGroup, gender);
        if (isAmputado) increment(secC["Con amputación por pie diabético"], ageGroup, gender);
        if (isHypertensive) increment(secC["Con diagnóstico asociado de hipertensión arterial"], ageGroup, gender);
        if (hasNefropatia) increment(secC["Con diagnóstico de enfermedad renal crónica"], ageGroup, gender);
        if (hasACV) increment(secC["Antecedente de ataque cerebro vascular"], ageGroup, gender);
        if (hasIAM) increment(secC["Antecedentes de infarto agudo al miocardio"], ageGroup, gender);
        if (hasRetinopatia) increment(secC["Retinopatía diabética"], ageGroup, gender);
    }
    
    if (isHypertensive) {
        if (isRacVigente) increment(secC["Con razón albúmina creatinina (RAC), vigente (HTA)"], ageGroup, gender);
        if (isVfgVigente) increment(secC["Con velocidad de filtración glomerular estimada (VFGE) vigente (HTA)"], ageGroup, gender);
        if (isRacVigente && isVfgVigente) increment(secC["Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente (HTA)"], ageGroup, gender);
        if ((p.presionSistolica ?? 0) >= 160 || (p.presionDiastolica ?? 0) >= 100) increment(secC["Con presión arterial igual o mayor 160/100 MMHG"], ageGroup, gender);
        if (hasNefropatia) increment(secC["Con diagnóstico de enfermedad renal crónica (HTA)"], ageGroup, gender);
        if (isProtocoloHearts) increment(secC["Protocolo Hearts"], ageGroup, gender);
    }

    const imc = p.imc;
    if (age && imc) {
        if (age < 65) {
            if (imc >= 25 && imc < 30) increment(secC["Sobrepeso: IMC entre 25 y 29.9 <65 años"], ageGroup, gender);
            if (imc >= 30) increment(secC["Obesidad: IMC igual o Mayor a 30KG/M2 <65 años"], ageGroup, gender);
        } else {
            if (imc >= 28 && imc < 32) increment(secC["Sobrepeso: IMC entre 28 y 31.9 >65 años"], ageGroup, gender);
            if (imc >= 32) increment(secC["Obesidad: IMC igual o Mayor a 32KG/M2 >65 años"], ageGroup, gender);
        }
    }
    
    if (!isSedentario) increment(secC["Personas en actividad física salud cardiovascular"], ageGroup, gender);
    if (isSmoker) increment(secC["Fumador actual (TOTAL)"], ageGroup, gender);

    let ercCounted = false;
    if (pauta) {
        if (pauta.includes('sin enfermedad renal')) {
            increment(secC["Sin enfermedad renal (S/ERC)"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g1')) {
            increment(secC["Etapa G1"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g2')) {
            increment(secC["Etapa G2"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g3a')) {
            increment(secC["Etapa G3a"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g3b')) {
            increment(secC["Etapa G3b"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g4')) {
            increment(secC["Etapa G4"], ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g5')) {
            increment(secC["Etapa G5"], ageGroup, gender); ercCounted = true;
        }
    }
    
    if (!pauta || pauta === 'no evaluado') {
        increment(secC["Desconoce si tiene ERC"], ageGroup, gender);
        ercCounted = true;
    }
    
    if(ercCounted) {
        increment(secC["TOTAL ERC"], ageGroup, gender);
    }
  }

  return data;
};

    

    

    
