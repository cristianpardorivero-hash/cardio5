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

const parseDate = (val: any): Date | null => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (!s) return null;

  const m1 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m1) {
    const d = new Date(+m1[3], +m1[2] - 1, +m1[1]);
    if (!isNaN(d.getTime())) return d;
  }
  
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const normalizeStr = (val: any): string => {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
};

const isConditionTrue = (value: any, textToMatch: string): boolean => {
    if (value === true) {
        return true;
    }
    if (value === undefined || value === null || value === false) {
        return false;
    }
    const normalizedValue = normalizeStr(value);
    if (normalizedValue === 'si' || normalizedValue === 'sí') return true;
    if (normalizedValue === 'no') return false;
    // Compara con el texto objetivo normalizado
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

    const isDiabetic = isConditionTrue(p.diabetes, 'Diabetes');
    const isHypertensive = isConditionTrue(p.hipertension, 'Hipertensión');
    const isDislipidemic = isConditionTrue(p.dislipidemia, 'Dislipidemia');
    const isSmoker = isConditionTrue(p.tabaquismo, 'Tabaquismo');
    
    const hasIAM = isConditionTrue(p.antecedentesInfarto, 'Antecedentes de Infarto (IAM)');
    const hasACV = isConditionTrue(p.accidenteCerebroVascularIsquemico, 'Accidente Cerebro Vascular Isquémico') || isConditionTrue(p.accidenteCerebroVascularHemorragico, 'Accidente Cerebro Vascular Hemorragico');
    const hasEAP = isConditionTrue(p.enfermedadArterialPeriferica, 'Enfermedad Arterial Periférica (pulsos)');
    const hasIC = isConditionTrue(p.insuficienciaCardiaca, 'Insuficiencia Cardíaca');
    const hasOtherECV = isConditionTrue(p.antecEnfCardioVascularAterosclerotica, 'Antec. Enf. CardioVascular Aterosclerótica') && !hasIAM && !hasACV;
    const hasNefropatia = isConditionTrue(p.nefropatia, 'Nefropatía');
    const hasRetinopatia = isConditionTrue(p.retinopatiaDiabetica, 'Retinopatía Diabética');
    const isAmputado = isConditionTrue(p.pacienteAmputadoPieDiabetico, 'Paciente Amputado Pie Diabético');
    const hasHipoglicemia = isConditionTrue(p.hipoglicemiaEpisodios, 'si');
    const isProtocoloHearts = isConditionTrue(p.usandoProtocoloHearts, 'si');
    const hasAntiagregantes = isConditionTrue(p.acidoAcetilsalicilico, 'Ácido Acetilsalicílico');
    const hasEstatinas = isConditionTrue(p.estatina, 'Estatina');
    const hasEnalapril = isConditionTrue(p.enalaprilLosartan, 'Enalapril, Losartán');
    const hasInsulina = isConditionTrue(p.insulina, 'Insulina');
    const isSedentario = isConditionTrue(p.sedentarismo, 'Sedentarismo');

    const rcv = normalizeStr(p.riesgoCardiovascular);
    const pauta = normalizeStr(p.pautaDeteccionEnfermedadRenalCronica);

    const fRAC = parseDate(p.fechaUltimoRAC);
    const isRacVigente = fRAC && (today.getTime() - fRAC.getTime()) / (1000 * 3600 * 24) <= 365;
    
    const fCtrl = parseDate(p.fechaControl);
    const isVfgVigente = !!(fCtrl && (p.velocidadFiltracionGlomerular != null));
    
    const fECG = parseDate(p.fechaUltimoElectrocardiograma);
    const isEcgVigente = fECG && (today.getTime() - fECG.getTime()) / (1000 * 3600 * 24) <= 365;

    const isFondoOjoVigente = normalizeStr(p.vigenciaFondoOjo).includes('vigente');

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
    inc(secA, "NUMERO DE PERSONAS EN PSCV", ageGroup, gender);
    if (rcv === "bajo") inc(secA, "Bajo", ageGroup, gender);
    if (rcv === "moderado" || rcv === "medio") inc(secA, "Moderado", ageGroup, gender);
    if (rcv === "alto") inc(secA, "Alto", ageGroup, gender);
    
    if (isHypertensive) inc(secA, "Hipertensión Arterial", ageGroup, gender);
    if (isDiabetic) inc(secA, "Diabetes Mellitus tipo 2", ageGroup, gender);
    if (isDislipidemic) inc(secA, "Dislipidemia", ageGroup, gender);
    
    if (isSmoker && age && age >= 55) inc(secA, "Tabaquismo ≥ 55 años", ageGroup, gender);
    if (hasIAM) inc(secA, "Antecedentes de Infarto Agudo al Miocardio (IAM)", ageGroup, gender);
    if (hasACV) inc(secA, "Antecedentes de Ataque Cerebro Vascular (ACV)", ageGroup, gender);
    
    if (hasEAP || hasIC || hasOtherECV) inc(secA, "Antecedentes de otras Enfermedades Cardiovasculares ECV (excepto IAM y ACV)", ageGroup, gender);
    if (pauta && !pauta.includes('sin enfermedad renal') && pauta !== 'no evaluado') inc(secA, "Enfermedad renal crónica (etapas 1 a 5)", ageGroup, gender);

    // --- SECCIÓN B ---
    const secB = data.sections.B;
    if (isHypertensive && age && age < 80 && paCompensated) inc(secB, "PA < 140/90 mmHg", ageGroup, gender);
    if (isHypertensive && age && age >= 80 && paCompensated80plus) inc(secB, "PA < 150/90 mmHg", ageGroup, gender);
    if (isDiabetic && age && age < 80 && hba1cCompensated7) inc(secB, "HbA1C<7%", ageGroup, gender);
    if (isDiabetic && age && age >= 80 && hba1cCompensated8) inc(secB, "HbA1C<8%", ageGroup, gender);
    if (isDiabetic && cat15) inc(secB, "HbA1C<7% - PA < 140/90mmHg y Colesterol LDL < 100 mg/dl", ageGroup, gender);
    if (rcv === 'alto' && ldlCompensated100) inc(secB, "Colesterol LDL < 100 mg/dL", ageGroup, gender);
    
    if (hasOtherECV) {
        if(hasAntiagregantes) inc(secB, "En tratamiento con Antiagregantes plaquetarios", ageGroup, gender);
        if(hasEstatinas) inc(secB, "En tratamiento con Estatina", ageGroup, gender);
        if(isSmoker) inc(secB, "Fumador actual", ageGroup, gender);
    }
    if (hasIAM) {
        if(hasAntiagregantes) inc(secB, "En tratamiento con Antiagregantes plaquetarios (IAM)", ageGroup, gender);
        if(hasEstatinas) inc(secB, "En tratamiento con Estatina (IAM)", ageGroup, gender);
        if(isSmoker) inc(secB, "Fumador actual (IAM)", ageGroup, gender);
    }
    if (hasACV) {
        if(hasAntiagregantes) inc(secB, "En tratamiento con Antiagregantes plaquetarios (ACV)", ageGroup, gender);
        if(hasEstatinas) inc(secB, "En tratamiento con Estatina (ACV)", ageGroup, gender);
        if(isSmoker) inc(secB, "Fumador actual (ACV)", ageGroup, gender);
    }

    // --- SECCIÓN C ---
    const secC = data.sections.C;
    if (isDiabetic) {
        if (isRacVigente) inc(secC, "Con razón albúmina creatinina (RAC), vigente", ageGroup, gender);
        if (isVfgVigente) inc(secC, "Con velocidad de filtración glomerular estimada (VFG), vigente", ageGroup, gender);
        if (isRacVigente && isVfgVigente) inc(secC, "Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente", ageGroup, gender);
        if (isFondoOjoVigente) inc(secC, "Con fondo de ojo, vigente", ageGroup, gender);
        
        const podVig = p.neuropatiaDiabeticaSensitiva != null;
        if(podVig) inc(secC, "Con atención podológica vigente", ageGroup, gender);

        if (isEcgVigente) inc(secC, "Con ECG vigente", ageGroup, gender);
        if (hasInsulina) inc(secC, "En tratamiento con insulina", ageGroup, gender);
        if (hasInsulina && hba1cCompensated7) inc(secC, "En tratamiento con insulina que logra meta con HBA1C según edad", ageGroup, gender); // Simplificado a <7
        if (hba1cOver9) inc(secC, "Con HBA1C >= 9 %", ageGroup, gender);
        if (isSmoker) inc(secC, "Fumador actual (DM2)", ageGroup, gender);
        if (ercAv && hasEnalapril) inc(secC, "Con ERC (todas las etapas) y en tratamiento con IECA o ARA II", ageGroup, gender);
        if (p.colesterolLDL != null) inc(secC, "Con un examen de colesterol LDL vigente", ageGroup, gender);
        if (hasHipoglicemia) inc(secC, "Con hipoglicemias recurrentes", ageGroup, gender);
        if (isAmputado) inc(secC, "Con amputación por pie diabético", ageGroup, gender);
        if (isHypertensive) inc(secC, "Con diagnóstico asociado de hipertensión arterial", ageGroup, gender);
        if (hasNefropatia) inc(secC, "Con diagnóstico de enfermedad renal crónica", ageGroup, gender);
        if (hasACV) inc(secC, "Antecedente de ataque cerebro vascular", ageGroup, gender);
        if (hasIAM) inc(secC, "Antecedentes de infarto agudo al miocardio", ageGroup, gender);
        if (hasRetinopatia) inc(secC, "Retinopatía diabética", ageGroup, gender);
    }
    
    if (isHypertensive) {
        if (isRacVigente) inc(secC, "Con razón albúmina creatinina (RAC), vigente (HTA)", ageGroup, gender);
        if (isVfgVigente) inc(secC, "Con velocidad de filtración glomerular estimada (VFGE) vigente (HTA)", ageGroup, gender);
        if (isRacVigente && isVfgVigente) inc(secC, "Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente (HTA)", ageGroup, gender);
        if ((p.presionSistolica ?? 0) >= 160 || (p.presionDiastolica ?? 0) >= 100) inc(secC, "Con presión arterial igual o mayor 160/100 MMHG", ageGroup, gender);
        if (hasNefropatia) inc(secC, "Con diagnóstico de enfermedad renal crónica (HTA)", ageGroup, gender);
        if (isProtocoloHearts) inc(secC, "Protocolo Hearts", ageGroup, gender);
    }

    const imc = p.imc;
    if (age && imc) {
        if (age < 65) {
            if (imc >= 25 && imc < 30) inc(secC, "Sobrepeso: IMC entre 25 y 29.9 <65 años", ageGroup, gender);
            if (imc >= 30) inc(secC, "Obesidad: IMC igual o Mayor a 30KG/M2 <65 años", ageGroup, gender);
        } else {
            if (imc >= 28 && imc < 32) inc(secC, "Sobrepeso: IMC entre 28 y 31.9 >65 años", ageGroup, gender);
            if (imc >= 32) inc(secC, "Obesidad: IMC igual o Mayor a 32KG/M2 >65 años", ageGroup, gender);
        }
    }
    
    if (!isSedentario) inc(secC, "Personas en actividad física salud cardiovascular", ageGroup, gender);
    if (isSmoker) inc(secC, "Fumador actual (TOTAL)", ageGroup, gender);

    let ercCounted = false;
    if (pauta) {
        if (pauta.includes('sin enfermedad renal')) {
            inc(secC, "Sin enfermedad renal (S/ERC)", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g1')) {
            inc(secC, "Etapa G1", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g2')) {
            inc(secC, "Etapa G2", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g3a')) {
            inc(secC, "Etapa G3a", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g3b')) {
            inc(secC, "Etapa G3b", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g4')) {
            inc(secC, "Etapa G4", ageGroup, gender); ercCounted = true;
        } else if (pauta.includes('etapa g5')) {
            inc(secC, "Etapa G5", ageGroup, gender); ercCounted = true;
        }
    }
    
    if (!pauta || pauta === 'no evaluado') {
        inc(secC, "Desconoce si tiene ERC", ageGroup, gender);
        ercCounted = true;
    }
    
    if(ercCounted) {
        inc(secC, "TOTAL ERC", ageGroup, gender);
    }
  }

  return data;
};