import { Patient, Encounter } from "@/lib/types";
import { parseDateRobust, normalize, hasDiagnostic } from "@/lib/clinical-computations";
import { isBefore, isAfter, add, startOfDay, subMonths } from "date-fns";

export const ageGroups = [
  "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49",
  "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80+",
] as const;

export type AgeGroup = (typeof ageGroups)[number];

export type GenderData = { hombres: number; mujeres: number; pueblosOriginarios: number; migrantes: number; total: number };
export type ConceptData = { total: GenderData; byAge: Record<AgeGroup, { hombres: number; mujeres: number }>; };
export type ReportSection = Record<string, ConceptData>;

export type RemP4Data = {
  sections: { A: ReportSection; B: ReportSection; C: ReportSection };
  quality: {
    totalProcessed: number;
    excludedUnder15: number;
    excludedNullAge: number;
    unknownSex: number;
    missingIMC: number;
    missingHbA1c: number;
    missingVFG: number;
  };
};

const getAgeGroup = (age?: number | null): AgeGroup | null => {
  if (age === null || age === undefined || isNaN(age) || age < 15) return null;
  if (age <= 19) return "15-19";
  if (age <= 24) return "20-24";
  if (age <= 29) return "25-29";
  if (age <= 34) return "30-34";
  if (age <= 39) return "35-39";
  if (age <= 44) return "40-44";
  if (age <= 49) return "45-49";
  if (age <= 54) return "50-54";
  if (age <= 59) return "55-59";
  if (age <= 64) return "60-64";
  if (age <= 69) return "65-69";
  if (age <= 74) return "70-74";
  if (age <= 79) return "75-79";
  return "80+";
};

const createEmptyConcept = (): ConceptData => {
  const byAge: any = {};
  for (const group of ageGroups) {
    byAge[group] = { hombres: 0, mujeres: 0 };
  }
  return { 
    total: { hombres: 0, mujeres: 0, pueblosOriginarios: 0, migrantes: 0, total: 0 }, 
    byAge 
  };
};

const checkASA = (p: Patient) => {
  const asaKeywords = ['aspirina', 'clopidogrel', 'asa', 'antiagregante'];
  return p.medications?.some(m => asaKeywords.some(kw => normalize(m).includes(kw))) || false;
};

const checkStatin = (p: Patient) => {
  const statinKeywords = ['atorvastatina', 'simvasta', 'rosuvasta', 'estatina'];
  return p.medications?.some(m => statinKeywords.some(kw => normalize(m).includes(kw))) || false;
};

const checkInsulin = (p: Patient, history: Encounter[]) => {
  if (p.insulina === true) return true;
  const insulinKeywords = ['insulina', 'nph', 'cristalina', 'glargina', 'lantus', 'toujeo', 'tresiba', 'humalog', 'novorapid'];
  const fromSummary = p.medications?.some(m => insulinKeywords.some(kw => normalize(m).includes(kw)));
  if (fromSummary) return true;
  return history.some(e => e.medications?.some(m => insulinKeywords.some(kw => normalize(m).includes(kw))));
};

/**
 * REGLAS CLÍNICAS REM P4
 */
const checkRule = (p: Patient, age: number, isHTA: boolean, isDM: boolean, indicatorId: string, asOfDate: Date, isDataValid: (d?: string | null) => boolean, history: Encounter[] = []): boolean => {
  switch (indicatorId) {
    // SECCIÓN A: Población
    case 'in_pscv': return true;
    case 'risk_low': return p.riskLevel === 'Bajo';
    case 'risk_mod': return p.riskLevel === 'Moderado';
    case 'risk_high': return p.riskLevel === 'Alto';
    case 'diag_hta': return isHTA;
    case 'diag_dm2': return isDM;
    case 'diag_dlp': return hasDiagnostic(p, 'dlp');
    case 'smoke_55': return (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false) && age >= 55;
    case 'diag_iam': return hasDiagnostic(p, 'iam');
    case 'diag_acv': return hasDiagnostic(p, 'acv');
    case 'diag_other_ecv': return hasDiagnostic(p, 'other_ecv');

    // SECCIÓN B: Metas (Sólo si el dato es previo o igual al corte)
    case 'comp_hta_140': 
      return isHTA && age < 80 && isDataValid(p.compensationHTA?.date) && p.compensationHTA?.status === 'Compensado' && (p.compensationHTA.value || 0) < 140;
    case 'comp_hta_150':
      return isHTA && age >= 80 && isDataValid(p.compensationHTA?.date) && p.compensationHTA?.status === 'Compensado' && (p.compensationHTA.value || 0) < 150;
    case 'comp_dm_7':
      return isDM && age < 80 && isDataValid(p.compensationDM2?.date) && p.compensationDM2?.status === 'Compensado' && (p.compensationDM2.value || 0) < 7;
    case 'comp_dm_8':
      return isDM && age >= 80 && isDataValid(p.compensationDM2?.date) && p.compensationDM2?.status === 'Compensado' && (p.compensationDM2.value || 0) < 8;
    case 'comp_ldl_70':
      return p.riskLevel === 'Alto' && isDataValid(p.lastLDL?.date) && p.lastLDL?.value != null && p.lastLDL.value < 70;
    case 'comp_ldl_100':
      return p.riskLevel === 'Moderado' && isDataValid(p.lastLDL?.date) && p.lastLDL?.value != null && p.lastLDL.value < 100;
    
    // SECCIÓN C: Seguimiento (Vigencia relativa al corte)
    case 'rac_vigente': 
      return isDataValid(p.vigencias?.rac?.lastDate) && !isBefore(new Date(p.vigencias!.rac!.dueDate!), asOfDate);
    case 'fo_vigente':
      return isDataValid(p.vigencias?.fondoOjo?.lastDate) && !isBefore(new Date(p.vigencias!.fondoOjo!.dueDate!), asOfDate);
    case 'ecg_vigente':
      return isDataValid(p.vigencias?.ecg?.lastDate) && !isBefore(new Date(p.vigencias!.ecg!.dueDate!), asOfDate);
    case 'vfg_vigente':
      return isDataValid(p.vigencias?.vfg?.lastDate) && !isBefore(new Date(p.vigencias!.vfg!.dueDate!), asOfDate);
    case 'smoke_screening':
      return isDataValid(p.lastEncounterDate);
    case 'diag_hta_dm2':
      return isHTA && isDM;
    case 'diag_erc_vfg':
      return hasDiagnostic(p, 'erc') || 
             history.some(e => e.racStatus === true) || 
             (isDataValid(p.lastVFG?.date) && (p.lastVFG?.value || 0) < 60);
    case 'meta_dm2_insulina':
      return p.medications?.some(m => normalize(m).includes('insulina')) || 
             history.some(e => e.insulina === true);
    // SECCIÓN C: Seguimiento Detallado
    case 'vfg_rac_both':
      return isDataValid(p.vigencias?.vfg?.lastDate) && isDataValid(p.vigencias?.rac?.lastDate);
    case 'insulin_use':
      return isDM && (p.medications?.some(m => normalize(m).includes('insulina')) || false);
    case 'hba1c_severe':
      return isDM && isDataValid(p.compensationDM2?.date) && (p.compensationDM2?.value || 0) >= 9;
    case 'imc_overweight':
      if (p.imc === null || p.imc === undefined) return false;
      return (age < 65) ? (p.imc >= 25 && p.imc < 30) : (p.imc >= 28 && p.imc < 32);
    case 'imc_obesity':
      if (p.imc === null || p.imc === undefined) return false;
      return (age < 65) ? (p.imc >= 30) : (p.imc >= 32);
    case 'asa_use_other': return hasDiagnostic(p, 'other_ecv') && checkASA(p);
    case 'asa_use_iam': return hasDiagnostic(p, 'iam') && checkASA(p);
    case 'asa_use_acv': return hasDiagnostic(p, 'acv') && checkASA(p);
    case 'statin_use_other': return hasDiagnostic(p, 'other_ecv') && checkStatin(p);
    case 'statin_use_iam': return hasDiagnostic(p, 'iam') && checkStatin(p);
    case 'statin_use_acv': return hasDiagnostic(p, 'acv') && checkStatin(p);
    case 'smoke_iam': return hasDiagnostic(p, 'iam') && (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false);
    case 'smoke_acv': return hasDiagnostic(p, 'acv') && (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false);
    case 'meta_dm2_triple':
      const hba1cOk = age < 80 ? (p.compensationDM2?.value || 0) < 7 : (p.compensationDM2?.value || 0) < 8;
      const paOk = age < 80 ? (p.compensationHTA?.value || 0) < 140 : (p.compensationHTA?.value || 0) < 150;
      const ldlOk = (p.lastLDL?.value || 1000) < 70;
      return isDM && hba1cOk && paOk && ldlOk && isDataValid(p.compensationDM2?.date) && isDataValid(p.compensationHTA?.date) && isDataValid(p.lastLDL?.date);
    case 'smoke_current':
      return (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false);

    case 'dm_rac_vig': return isDM && isDataValid(p.vigencias?.rac?.lastDate);
    case 'dm_vfg_vig': return isDM && isDataValid(p.vigencias?.vfg?.lastDate);
    case 'dm_both_vig': return isDM && isDataValid(p.vigencias?.vfg?.lastDate) && isDataValid(p.vigencias?.rac?.lastDate);
    case 'dm_fo_vig': return isDM && isDataValid(p.vigencias?.fondoOjo?.lastDate);
    case 'dm_podology': return isDM && (!!p.footEvaluation || history.some(e => !!e.footEvaluation));
    case 'dm_ecg_vig': return isDM && isDataValid(p.vigencias?.ecg?.lastDate);
    case 'dm_insulin': return isDM && checkInsulin(p, history);
    case 'dm_insulin_meta': 
      const metaHb = age < 80 ? 7 : 8;
      return isDM && checkInsulin(p, history) && (p.compensationDM2?.value || 10) < metaHb && isDataValid(p.compensationDM2?.date);
    case 'dm_hba1c_9': return isDM && (p.compensationDM2?.value || 0) >= 9 && isDataValid(p.compensationDM2?.date);
    case 'dm_smoke': return isDM && (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false);
    case 'dm_erc_ieca':
      const hasERC = hasDiagnostic(p, 'erc') || (p.lastVFG?.value || 100) < 60;
      const iecaAraKeywords = ['enalapril', 'losartan', 'candesartan', 'valsartan', 'ieca', 'ara'];
      const hasMeds = p.medications?.some(m => iecaAraKeywords.some(kw => normalize(m).includes(kw)));
      return isDM && hasERC && !!hasMeds;
    case 'dm_ldl_vig': return isDM && isDataValid(p.lastLDL?.date);
    case 'dm_hypo': return isDM && history.some(e => normalize(e.diabetes || "").includes('hipoglicemia'));
    
    // Pie Riesgo
    case 'pie_bajo': return isDM && normalize(p.riesgoCardiovascular || "").includes('bajo');
    case 'pie_mod': return isDM && normalize(p.riesgoCardiovascular || "").includes('mod');
    case 'pie_alto': return isDM && normalize(p.riesgoCardiovascular || "").includes('alto');
    case 'pie_max': return isDM && normalize(p.riesgoCardiovascular || "").includes('max');
    
    // Ulceras
    case 'ulcer_conv': return (p.activeUlcer === true || history.some(e => e.activeUlcer === true)) && history.some(e => normalize(e.footEvaluation || "").includes('conv'));
    case 'ulcer_avan': return (p.activeUlcer === true || history.some(e => e.activeUlcer === true)) && history.some(e => normalize(e.footEvaluation || "").includes('avan'));
    case 'ulcer_desc': return (p.activeUlcer === true || history.some(e => e.activeUlcer === true)); 
    
    // Amputacion/Asociados
    case 'dm_ampu': return isDM && (p.vascularAmputation === true || history.some(e => e.vascularAmputation === true));
    case 'dm_hta': return isDM && isHTA;
    case 'dm_erc': return isDM && (hasDiagnostic(p, 'erc') || (p.lastVFG?.value || 100) < 60);
    case 'dm_acv': return isDM && hasDiagnostic(p, 'acv');
    case 'dm_iam': return isDM && hasDiagnostic(p, 'iam');
    case 'dm_retin': return isDM && (p.retinopatia === true || history.some(e => e.retinopatia === true));

    default: return false;
  }
};

export const aggregateRemP4Data = (patients: Patient[], asOfDate: Date, onlyActive: boolean, allEncounters?: Encounter[]): RemP4Data => {
  // Agrupar encuentros por paciente si se proveen
  const encountersByPatient = new Map<string, Encounter[]>();
  if (allEncounters) {
    allEncounters.forEach(e => {
      const list = encountersByPatient.get(e.patientId) || [];
      list.push(e);
      encountersByPatient.set(e.patientId, list);
    });
  }

  // Helper para validar si un dato clínico es válido para la fecha de corte (Vigencia 12 meses)
  // Helper para validar si un dato clínico es válido para la fecha de corte (Vigencia 12 meses)
  const isDataValid = (dateStr?: string | null) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const twelveMonthsAgo = subMonths(asOfDate, 12);
    return !isNaN(d.getTime()) && !isAfter(d, asOfDate) && !isBefore(d, twelveMonthsAgo);
  };

  const report: RemP4Data = {
    sections: {
      A: {
        "NUMERO DE PERSONAS EN PSCV": createEmptyConcept(),
        "Bajo": createEmptyConcept(),
        "Moderado": createEmptyConcept(),
        "Alto": createEmptyConcept(),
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
        "Personas Bajo Control por Hipertensión|PA < 140/90 mmHg": createEmptyConcept(),
        "Personas Bajo Control por Hipertensión|PA < 150/90 mmHg": createEmptyConcept(),
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 7%": createEmptyConcept(),
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 8%": createEmptyConcept(),
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 7% - PA < 140/90 mmHg y Colesterol LDL < 70 mg/dl": createEmptyConcept(),
        "Personas con RCV alto|Colesterol LDL < 70 mg/dl": createEmptyConcept(),
        "Personas con antecedentes ECV (excepto IAM y ACV)|En tratamiento con Antiagregantes plaquetarios": createEmptyConcept(),
        "Personas con antecedentes ECV (excepto IAM y ACV)|En tratamiento con Estatina": createEmptyConcept(),
        "Personas con antecedentes de IAM|En tratamiento con Antiagregantes plaquetarios": createEmptyConcept(),
        "Personas con antecedentes de IAM|En tratamiento con Estatina": createEmptyConcept(),
        "Personas con antecedentes de IAM|Fumador actual": createEmptyConcept(),
        "Personas con antecedentes de ACV|En tratamiento con Antiagregantes plaquetarios": createEmptyConcept(),
        "Personas con antecedentes de ACV|En tratamiento con Estatina": createEmptyConcept(),
        "Personas con antecedentes de ACV|Fumador actual": createEmptyConcept(),
      },
      C: {
        "PERSONAS CON DIABETES EN PSCV|Con razón albúmina creatinina (RAC), vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con velocidad de filtración glomerular estimada (VFG), vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con fondo de ojo, vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con atención podológica vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con ECG vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|En tratamiento con insulina": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|En tratamiento con insulina que logra meta con HBA1C según edad": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con HBA1C >= 9 %": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Fumador actual": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con ERC (todas las etapas) y en tratamiento con IECA o ARA II": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con un examen de colesterol LDL vigente": createEmptyConcept(),
        "PERSONAS CON DIABETES EN PSCV|Con hipoglicemias recurrentes": createEmptyConcept(),
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo bajo": createEmptyConcept(),
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo moderado": createEmptyConcept(),
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo alto": createEmptyConcept(),
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo máximo": createEmptyConcept(),
        "Con úlceras activas de pie diabético tratadas con curación|Curación Convencional": createEmptyConcept(),
        "Con úlceras activas de pie diabético tratadas con curación|Curación Avanzada": createEmptyConcept(),
        "Con úlceras activas de pie diabético tratadas con curación|Con ayuda técnica de descarga": createEmptyConcept(),
        "Con amputación por pie diabético": createEmptyConcept(),
        "Con diagnóstico asociado de hipertensión arterial": createEmptyConcept(),
        "Con diagnóstico de enfermedad renal crónica": createEmptyConcept(),
        "Antecedente de ataque cerebro vascular": createEmptyConcept(),
        "Antecedentes de infarto agudo al miocardio": createEmptyConcept(),
        "Retinopatía diabética": createEmptyConcept(),
      }
    },
    quality: {
      totalProcessed: 0,
      excludedUnder15: 0,
      excludedNullAge: 0,
      unknownSex: 0,
      missingIMC: 0,
      missingHbA1c: 0,
      missingVFG: 0,
    }
  };

  const inc = (section: keyof typeof report.sections, key: string, ageGroup: AgeGroup, gender: "hombres" | "mujeres") => {
    const concept = report.sections[section][key];
    if (!concept) return;
    concept.total[gender]++;
    concept.total.total++;
    concept.byAge[ageGroup][gender]++;
  };

  for (const pBase of patients) {
    // Reconstrucción histórica si tenemos los encuentros
    let p = pBase;
    const pEncounters = encountersByPatient.get(pBase.id);
    let history: Encounter[] = [];
    
    if (pEncounters) {
      history = pEncounters
        .filter(e => !isAfter(new Date(e.fechaAtencion), asOfDate))
        .sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime());
      
      if (history.length > 0) {
        const latest = history[0];
        const lastHTA = history.find(e => e.presionSistolica != null);
        const lastDM = history.find(e => e.resultadoHemoglobinaGlicosilada != null);
        const lastLDL = history.find(e => e.colesterolLDL != null);
        const lastVFG = history.find(e => e.velocidadFiltracionGlomerular != null);
        const lastIMC = history.find(e => e.imc != null);

        p = {
          ...pBase,
          lastEncounterDate: latest.fechaAtencion,
          compensationHTA: lastHTA ? { 
            value: lastHTA.presionSistolica, 
            date: lastHTA.fechaAtencion,
            status: (lastHTA.presionSistolica || 0) < 140 ? 'Compensado' : 'No Compensado'
          } : null,
          compensationDM2: lastDM ? { 
            value: lastDM.resultadoHemoglobinaGlicosilada, 
            date: lastDM.fechaAtencion,
            status: (lastDM.resultadoHemoglobinaGlicosilada || 0) < 7 ? 'Compensado' : 'No Compensado'
          } : null,
          lastLDL: lastLDL ? { value: lastLDL.colesterolLDL!, date: lastLDL.fechaAtencion } : null,
          lastVFG: lastVFG ? { value: lastVFG.velocidadFiltracionGlomerular!, date: lastVFG.fechaAtencion } : null,
          imc: lastIMC?.imc
        } as Patient;
      } else {
        // No existía el paciente (o no tenía atenciones) antes del corte
        p = { ...pBase, lastEncounterDate: null };
      }
    }

    report.quality.totalProcessed++;

    // Filtro por Estado (Relativo a la fecha de corte)
    if (onlyActive) {
      if (!p.lastEncounterDate) continue;
      const lastEncDate = new Date(p.lastEncounterDate);
      const twelveMonthsAgo = subMonths(asOfDate, 12);
      
      if (isAfter(lastEncDate, asOfDate) || isBefore(lastEncDate, twelveMonthsAgo)) continue;
    }

    // Filtro por Edad
    if (p.edadAnos === null || p.edadAnos === undefined) {
      report.quality.excludedNullAge++;
      continue;
    }
    if (p.edadAnos < 15) {
      report.quality.excludedUnder15++;
      continue;
    }

    const systemYear = 2026; 
    const reportYear = asOfDate.getFullYear();
    const estimatedAge = Math.max(0, (p.edadAnos || 0) - (systemYear - reportYear));
    const ageGroup = getAgeGroup(estimatedAge);
    if (!ageGroup) continue;

    const sexNormalized = normalize(p.sexo || "");
    const gender = sexNormalized.includes("masc") || sexNormalized === "h" || sexNormalized === "m" 
        ? "hombres" 
        : (sexNormalized.includes("fem") || sexNormalized === "f" || sexNormalized === "mujer" ? "mujeres" : null);

    if (!gender) {
      report.quality.unknownSex++;
      continue;
    }

    const isHTA = hasDiagnostic(p, 'hta');
    const isDM = hasDiagnostic(p, 'dm');

    // Calidad de Datos (Vigente al corte)
    if (isDM && !isDataValid(p.lastVFG?.date)) report.quality.missingVFG++;
    if (isDM && !isDataValid(p.compensationDM2?.date)) report.quality.missingHbA1c++;

    // Mapeo Secciones
    const sectionConfig = [
      { id: 'A', mapping: { 
        "NUMERO DE PERSONAS EN PSCV": "in_pscv",
        "Bajo": "risk_low",
        "Moderado": "risk_mod",
        "Alto": "risk_high",
        "Hipertensión Arterial": "diag_hta",
        "Diabetes Mellitus tipo 2": "diag_dm2",
        "Dislipidemia": "diag_dlp",
        "Tabaquismo ≥ 55 años": "smoke_55",
        "Antecedentes de Infarto Agudo al Miocardio (IAM)": "diag_iam",
        "Antecedentes de Ataque Cerebro Vascular (ACV)": "diag_acv",
        "Antecedentes de otras Enfermedades Cardiovasculares ECV (excepto IAM y ACV)": "diag_other_ecv",
        "Enfermedad renal crónica (etapas 1 a 5)": "diag_erc_vfg",
      }},
      { id: 'B', mapping: {
        "Personas Bajo Control por Hipertensión|PA < 140/90 mmHg": "comp_hta_140",
        "Personas Bajo Control por Hipertensión|PA < 150/90 mmHg": "comp_hta_150",
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 7%": "comp_dm_7",
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 8%": "comp_dm_8",
        "Personas Bajo Control por Diabetes Mellitus|HbA1c < 7% - PA < 140/90 mmHg y Colesterol LDL < 70 mg/dl": "meta_dm2_triple",
        "Personas con RCV alto|Colesterol LDL < 70 mg/dl": "comp_ldl_70",
        "Personas con antecedentes ECV (excepto IAM y ACV)|En tratamiento con Antiagregantes plaquetarios": "asa_use_other",
        "Personas con antecedentes ECV (excepto IAM y ACV)|En tratamiento con Estatina": "statin_use_other",
        "Personas con antecedentes de IAM|En tratamiento con Antiagregantes plaquetarios": "asa_use_iam",
        "Personas con antecedentes de IAM|En tratamiento con Estatina": "statin_use_iam",
        "Personas con antecedentes de IAM|Fumador actual": "smoke_iam",
        "Personas con antecedentes de ACV|En tratamiento con Antiagregantes plaquetarios": "asa_use_acv",
        "Personas con antecedentes de ACV|En tratamiento con Estatina": "statin_use_acv",
        "Personas con antecedentes de ACV|Fumador actual": "smoke_acv",
      }},
      { id: 'C', mapping: {
        "PERSONAS CON DIABETES EN PSCV|Con razón albúmina creatinina (RAC), vigente": "dm_rac_vig",
        "PERSONAS CON DIABETES EN PSCV|Con velocidad de filtración glomerular estimada (VFG), vigente": "dm_vfg_vig",
        "PERSONAS CON DIABETES EN PSCV|Con velocidad de filtración glomerular estimada (VFGE) y con razón albúmina creatinina (RAC) vigente": "dm_both_vig",
        "PERSONAS CON DIABETES EN PSCV|Con fondo de ojo, vigente": "dm_fo_vig",
        "PERSONAS CON DIABETES EN PSCV|Con atención podológica vigente": "dm_podology",
        "PERSONAS CON DIABETES EN PSCV|Con ECG vigente": "dm_ecg_vig",
        "PERSONAS CON DIABETES EN PSCV|En tratamiento con insulina": "dm_insulin",
        "PERSONAS CON DIABETES EN PSCV|En tratamiento con insulina que logra meta con HBA1C según edad": "dm_insulin_meta",
        "PERSONAS CON DIABETES EN PSCV|Con HBA1C >= 9 %": "dm_hba1c_9",
        "PERSONAS CON DIABETES EN PSCV|Fumador actual": "dm_smoke",
        "PERSONAS CON DIABETES EN PSCV|Con ERC (todas las etapas) y en tratamiento con IECA o ARA II": "dm_erc_ieca",
        "PERSONAS CON DIABETES EN PSCV|Con un examen de colesterol LDL vigente": "dm_ldl_vig",
        "PERSONAS CON DIABETES EN PSCV|Con hipoglicemias recurrentes": "dm_hypo",
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo bajo": "pie_bajo",
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo moderado": "pie_mod",
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo alto": "pie_alto",
        "Con evaluación vigente del pie según pauta de estimación del riesgo...|Riesgo máximo": "pie_max",
        "Con úlceras activas de pie diabético tratadas con curación|Curación Convencional": "ulcer_conv",
        "Con úlceras activas de pie diabético tratadas con curación|Curación Avanzada": "ulcer_avan",
        "Con úlceras activas de pie diabético tratadas con curación|Con ayuda técnica de descarga": "ulcer_desc",
        "Con amputación por pie diabético": "dm_ampu",
        "Con diagnóstico asociado de hipertensión arterial": "dm_hta",
        "Con diagnóstico de enfermedad renal crónica": "dm_erc",
        "Antecedente de ataque cerebro vascular": "dm_acv",
        "Antecedentes de infarto agudo al miocardio": "dm_iam",
        "Retinopatía diabética": "dm_retin",
      }}
    ];

    sectionConfig.forEach(sec => {
      Object.entries(sec.mapping).forEach(([label, ruleId]) => {
        if (checkRule(p, estimatedAge, isHTA, isDM, ruleId, asOfDate, isDataValid, history)) {
          inc(sec.id as keyof typeof report.sections, label, ageGroup, gender);
        }
      });
    });
  }

  return report;
};
