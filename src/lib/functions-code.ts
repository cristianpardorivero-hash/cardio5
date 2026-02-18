/**
 * CLOUD FUNCTIONS - LÓGICA DE PRÓXIMOS CONTROLES PSCV
 * 
 * Implementación robusta con normalización de acentos para producción.
 */

/*
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

// --- 1) NORMALIZACIÓN ROBUSTA (INMUNE A ACENTOS) ---
function normalizeStaffType(raw: string): "MEDICO" | "ENFERMERA" | "NUTRICIONISTA" | null {
    if (!raw) return null;
    const s = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    if (s.includes("MEDICO")) return "MEDICO";
    if (s.includes("ENFERMER")) return "ENFERMERA";
    if (s.includes("NUTRICION")) return "NUTRICIONISTA";
    return null;
}

// --- 2) OBTENCIÓN DE ÚLTIMAS FECHAS ---
async function getLatestDates(patientId: string) {
    const encounters = await db.collection(`patients/${patientId}/encounters`)
        .orderBy('fechaAtencion', 'desc')
        .get();

    const latest = {
        ultimaMedico: null as string | null,
        ultimaEnfermera: null as string | null,
        ultimaNutricionista: null as string | null,
    };

    encounters.docs.forEach(doc => {
        const data = doc.data();
        const type = normalizeStaffType(data.professional?.type || "");
        if (!type || !data.fechaAtencion) return;

        if (type === "MEDICO" && !latest.ultimaMedico) latest.ultimaMedico = data.fechaAtencion;
        if (type === "ENFERMERA" && !latest.ultimaEnfermera) latest.ultimaEnfermera = data.fechaAtencion;
        if (type === "NUTRICIONISTA" && !latest.ultimaNutricionista) latest.ultimaNutricionista = data.fechaAtencion;
    });

    return latest;
}

// --- 3) CÁLCULO DE PRÓXIMOS CONTROLES (REPLICA EXACTA PSCV) ---
function computeNextControls(risk: string, dates: any) {
    const { ultimaMedico, ultimaEnfermera } = dates;
    let fechaUltima: string | null = null;
    let tipoUltimo: "MEDICO" | "ENFERMERA" | null = null;

    if (ultimaMedico && !ultimaEnfermera) {
        fechaUltima = ultimaMedico;
        tipoUltimo = "MEDICO";
    } else if (!ultimaMedico && ultimaEnfermera) {
        fechaUltima = ultimaEnfermera;
        tipoUltimo = "ENFERMERA";
    } else if (ultimaMedico && ultimaEnfermera) {
        if (new Date(ultimaMedico).getTime() > new Date(ultimaEnfermera).getTime()) {
            fechaUltima = ultimaMedico;
            tipoUltimo = "MEDICO";
        } else {
            fechaUltima = ultimaEnfermera;
            tipoUltimo = "ENFERMERA";
        }
    }

    if (!fechaUltima || !tipoUltimo) return null;

    const baseDate = new Date(fechaUltima);
    let nextMedico: string | null = null;
    let nextEnfermera: string | null = null;
    let nextNutricionista: string | null = null;

    const riskNorm = risk.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    if (riskNorm === "BAJO") {
        baseDate.setFullYear(baseDate.getFullYear() + 1);
        const iso = baseDate.toISOString().split('T')[0];
        nextMedico = iso;
        nextNutricionista = iso;
    } else if (riskNorm === "MODERADO" || riskNorm === "ALTO") {
        const months = riskNorm === "MODERADO" ? 6 : 3;
        baseDate.setMonth(baseDate.getMonth() + months);
        const iso = baseDate.toISOString().split('T')[0];

        if (tipoUltimo === "ENFERMERA") {
            nextMedico = iso;
            nextNutricionista = iso;
        } else {
            nextEnfermera = iso;
        }
    }

    return {
        medico: nextMedico,
        enfermera: nextEnfermera,
        nutricionista: nextNutricionista,
        basedOn: { lastDate: fechaUltima, lastType: tipoUltimo },
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
}

export const onEncounterWrite = functions.firestore
    .document('patients/{patientId}/encounters/{encounterId}')
    .onWrite(async (change, context) => {
        const { patientId } = context.params;
        const patientDoc = await db.collection('patients').doc(patientId).get();
        if (!patientDoc.exists) return null;

        const data = patientDoc.data();
        const risk = data?.riskLevel || "Desconocido";
        const dates = await getLatestDates(patientId);
        const nextControls = computeNextControls(risk, dates);

        if (nextControls) {
            return db.collection('patients').doc(patientId).update({ nextControls });
        }
        return null;
    });
*/