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

/**
 * REGLAS CLÍNICAS REM P4
 */
const checkRule = (p: Patient, indicatorId: string, asOfDate: Date, isDataValid: (d?: string | null) => boolean): boolean => {
  const isHTA = hasDiagnostic(p, 'hta');
  const isDM = hasDiagnostic(p, 'dm');
  
  // Estimar edad al corte (basado en la fecha de simulación del sistema feb 2026)
  const systemYear = 2026; 
  const reportYear = asOfDate.getFullYear();
  const age = Math.max(0, (p.edadAnos || 0) - (systemYear - reportYear));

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
      return hasDiagnostic(p, 'erc') || (isDataValid(p.lastVFG?.date) && p.lastVFG!.value < 60);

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
    case 'smoke_current':
      return (p.comorbidities?.some(c => normalize(c).includes('tabaquismo')) || false);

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
        "Clasificación Riesgo: Bajo": createEmptyConcept(),
        "Clasificación Riesgo: Moderado": createEmptyConcept(),
        "Clasificación Riesgo: Alto": createEmptyConcept(),
        "Diagnóstico: Hipertensión Arterial": createEmptyConcept(),
        "Diagnóstico: Diabetes Mellitus tipo 2": createEmptyConcept(),
        "Multimorbilidad: HTA + DM2": createEmptyConcept(),
        "Diagnóstico: Dislipidemia": createEmptyConcept(),
        "Enfermedad Renal Crónica (ERC)": createEmptyConcept(),
        "Fumador actual": createEmptyConcept(),
        "Antecedente IAM": createEmptyConcept(),
        "Antecedente ACV": createEmptyConcept(),
      },
      B: {
        "HTA: PA < 140/90 (< 80 años)": createEmptyConcept(),
        "HTA: PA < 150/90 (≥ 80 años)": createEmptyConcept(),
        "DM2: HbA1c < 7% (< 80 años)": createEmptyConcept(),
        "DM2: HbA1c < 8% (≥ 80 años)": createEmptyConcept(),
        "DLP: LDL < 70 (Riesgo Alto)": createEmptyConcept(),
        "DLP: LDL < 100 (Riesgo Mod)": createEmptyConcept(),
      },
      C: {
        "DM2: RAC vigente": createEmptyConcept(),
        "DM2: Fondo de Ojo vigente": createEmptyConcept(),
        "VFG + RAC vigente": createEmptyConcept(),
        "En tratamiento con insulina": createEmptyConcept(),
        "Con HBA1C >= 9 %": createEmptyConcept(),
        "Todos: ECG vigente": createEmptyConcept(),
        "Sobrepeso (según edad)": createEmptyConcept(),
        "Obesidad (según edad)": createEmptyConcept(),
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
    
    if (pEncounters) {
      const history = pEncounters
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
        "Clasificación Riesgo: Bajo": "risk_low",
        "Clasificación Riesgo: Moderado": "risk_mod",
        "Clasificación Riesgo: Alto": "risk_high",
        "Diagnóstico: Hipertensión Arterial": "diag_hta",
        "Diagnóstico: Diabetes Mellitus tipo 2": "diag_dm2",
        "Multimorbilidad: HTA + DM2": "diag_hta_dm2",
        "Diagnóstico: Dislipidemia": "diag_dlp",
        "Enfermedad Renal Crónica (ERC)": "diag_erc_vfg",
        "Fumador actual": "smoke_current",
        "Antecedente IAM": "diag_iam",
        "Antecedente ACV": "diag_acv",
      }},
      { id: 'B', mapping: {
        "HTA: PA < 140/90 (< 80 años)": "comp_hta_140",
        "HTA: PA < 150/90 (≥ 80 años)": "comp_hta_150",
        "DM2: HbA1c < 7% (< 80 años)": "comp_dm_7",
        "DM2: HbA1c < 8% (≥ 80 años)": "comp_dm_8",
        "DLP: LDL < 70 (Riesgo Alto)": "comp_ldl_70",
        "DLP: LDL < 100 (Riesgo Mod)": "comp_ldl_100",
      }},
      { id: 'C', mapping: {
        "DM2: RAC vigente": "rac_vigente",
        "DM2: Fondo de Ojo vigente": "fo_vigente",
        "VFG + RAC vigente": "vfg_rac_both",
        "En tratamiento con insulina": "insulin_use",
        "Con HBA1C >= 9 %": "hba1c_severe",
        "Todos: ECG vigente": "ecg_vigente",
        "Sobrepeso (según edad)": "imc_overweight",
        "Obesidad (según edad)": "imc_obesity",
      }}
    ];

    sectionConfig.forEach(sec => {
      Object.entries(sec.mapping).forEach(([label, ruleId]) => {
        if (checkRule(p, ruleId, asOfDate, isDataValid)) {
          inc(sec.id as any, label, ageGroup, gender);
        }
      });
    });
  }

  return report;
};
