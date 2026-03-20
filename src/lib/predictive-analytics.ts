import { Patient, Encounter } from "./types";
import { differenceInDays } from "date-fns";
import { parseDateRobust, SIMULATION_DATE } from "./clinical-computations";

/**
 * Motor Heurístico Predictivo FASE 3
 * Estima la probabilidad matemática (0-100) de que el paciente sufra un Accidente Cerebrovascular 
 * o Infarto Agudo al Miocardio en los próximos 12 meses basado en la variabilidad 
 * de la presión arterial sistólica y comorbilidades pesadas.
 */
export function calculateCVEventRisk(patient: Patient, encounters: Encounter[]): number {
    if (!encounters || encounters.length === 0) return 15; // Riesgo base por ceguera de datos

    let riskScore = 0;
    const sorted = [...encounters]
      .filter(e => e.fechaAtencion)
      .sort((a,b) => parseDateRobust(b.fechaAtencion)!.getTime() - parseDateRobust(a.fechaAtencion)!.getTime());
      
    // 1. Variabilidad PAS (Últimos 3 controles) - Regla Clínica Avanzada
    const last3PAS = sorted.slice(0, 3).map(e => e.presionSistolica).filter((p): p is number => p != null && p > 0);
    if (last3PAS.length >= 2) {
        const mean = last3PAS.reduce((a,b)=>a+b, 0) / last3PAS.length;
        const variance = last3PAS.reduce((a,b)=>a + Math.pow(b - mean, 2), 0) / last3PAS.length;
        const stdDev = Math.sqrt(variance);
        
        if (stdDev > 15) riskScore += 35; // Altamente peligroso (Fluctuaciones severas)
        else if (stdDev > 10) riskScore += 20;
        else if (stdDev > 5) riskScore += 10;
        
        if (mean > 160) riskScore += 25;
        else if (mean > 140) riskScore += 15;
    } else if (last3PAS.length === 1 && last3PAS[0] > 140) {
        riskScore += 20;
    }

    // 2. Modificadores Demográficos
    if (patient.edadAnos && patient.edadAnos > 75) riskScore += 15;
    else if (patient.edadAnos && patient.edadAnos > 65) riskScore += 10;
    
    // 3. Modificador Metabólico (Glicemia no controlada potecia daño endotelial)
    const lastHb = sorted[0]?.resultadoHemoglobinaGlicosilada;
    if (lastHb && lastHb > 9) riskScore += 20;
    else if (lastHb && lastHb > 7) riskScore += 10;
    
    // 4. Base Institucional
    if (patient.riskLevel === 'Alto') riskScore += 15;
    if (patient.riskLevel === 'Moderado') riskScore += 5;
    
    return Math.min(Math.round(riskScore), 98);
}

/**
 * Algoritmo de Predicción Temprana de Fuga de Paciente (Modelo de Retención)
 * Analiza la frecuencia histórica de asistencia vs la inasistencia actual 
 * para detectar abandono semanas antes de que venza el plazo legal (365d).
 */
export function calculateAbandonmentRisk(patient: Patient, encounters: Encounter[]): number {
    if (!encounters || encounters.length === 0) return 90; // Ausencia total térmica

    let riskScore = 10; // Riesgo basal sociodemográfico general
    const sorted = [...encounters]
      .filter(e => e.fechaAtencion)
      .sort((a,b) => parseDateRobust(b.fechaAtencion)!.getTime() - parseDateRobust(a.fechaAtencion)!.getTime());
      
    const lastEncDate = parseDateRobust(sorted[0].fechaAtencion);
    if (!lastEncDate) return 90;

    const daysSinceLast = differenceInDays(SIMULATION_DATE, lastEncDate);
    
    // Ya abandonó formalmente el programa (Desertor 100%)
    if (daysSinceLast >= 365) return 99;
    
    // Gap Crítico Actual
    if (daysSinceLast > 180) riskScore += 35;
    else if (daysSinceLast > 90) riskScore += 15;

    // Matemática de Brecha Propia Promedio (Profiling conductual del paciente)
    if (sorted.length >= 2) {
        let totalGap = 0;
        for (let i = 0; i < sorted.length - 1; i++) {
            const d1 = parseDateRobust(sorted[i].fechaAtencion);
            const d2 = parseDateRobust(sorted[i+1].fechaAtencion);
            if (d1 && d2) {
                totalGap += differenceInDays(d1, d2);
            }
        }
        const avgGap = totalGap / (sorted.length - 1);
        
        if (avgGap > 180) riskScore += 25; // Históricamente desapegado
        else if (avgGap > 120) riskScore += 10;
        
        // ¿La inasistencia actual rompió su propio molde conductual?
        if (daysSinceLast > (avgGap * 1.5)) {
            riskScore += 20; // Alta probabilidad visual de que "se rindió"
        }
    } else {
        // Debutantes que no volvieron
        riskScore += 25;
    }

    return Math.min(Math.round(riskScore), 98);
}
