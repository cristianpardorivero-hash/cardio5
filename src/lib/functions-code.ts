/**
 * CLOUD FUNCTIONS - LÓGICA DE PRÓXIMOS CONTROLES PSCV
 * 
 * Este archivo contiene la implementación solicitada para desplegar en Firebase Functions.
 * Utiliza el SDK de Admin para gestionar los cálculos automáticos.
 */

/*
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

// --- 1) NORMALIZACIÓN DE TIPOS DE FUNCIONARIO ---
function normalizeStaffType(raw: string): "MEDICO" | "ENFERMERA" | "NUTRICIONISTA" | null {
    if (!raw) return null;
    const s = raw.toUpperCase();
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
        ultimaMedico: null as admin.firestore.Timestamp | null,
        ultimaEnfermera: null as admin.firestore.Timestamp | null,
        ultimaNutricionista: null as admin.firestore.Timestamp | null,
    };

    encounters.docs.forEach(doc => {
        const data = doc.data();
        const type = normalizeStaffType(data.professional?.type || "");
        const attendedAt = data.fechaAtencion ? admin.firestore.Timestamp.fromDate(new Date(data.fechaAtencion)) : null;
        
        if (!type || !attendedAt) return;

        if (type === "MEDICO" && !latest.ultimaMedico) latest.ultimaMedico = attendedAt;
        if (type === "ENFERMERA" && !latest.ultimaEnfermera) latest.ultimaEnfermera = attendedAt;
        if (type === "NUTRICIONISTA" && !latest.ultimaNutricionista) latest.ultimaNutricionista = attendedAt;
    });

    return latest;
}

// --- 3) CÁLCULO DE PRÓXIMOS CONTROLES (REPLICA EXACTA) ---
function computeNextControls(risk: string, dates: any) {
    const { ultimaMedico, ultimaEnfermera } = dates;

    let fechaUltima: admin.firestore.Timestamp | null = null;
    let tipoUltimo: "MEDICO" | "ENFERMERA" | null = null;

    if (ultimaMedico && !ultimaEnfermera) {
        fechaUltima = ultimaMedico;
        tipoUltimo = "MEDICO";
    } else if (!ultimaMedico && ultimaEnfermera) {
        fechaUltima = ultimaEnfermera;
        tipoUltimo = "ENFERMERA";
    } else if (ultimaMedico && ultimaEnfermera) {
        if (ultimaMedico.toMillis() > ultimaEnfermera.toMillis()) {
            fechaUltima = ultimaMedico;
            tipoUltimo = "MEDICO";
        } else {
            fechaUltima = ultimaEnfermera;
            tipoUltimo = "ENFERMERA";
        }
    }

    if (!fechaUltima || !tipoUltimo) return null;

    const baseDate = fechaUltima.toDate();
    let nextMedico: Date | null = null;
    let nextEnfermera: Date | null = null;
    let nextNutricionista: Date | null = null;

    if (risk === "BAJO") {
        const fechaProx = new Date(baseDate);
        fechaProx.setMonth(fechaProx.getMonth() + 12);
        nextMedico = fechaProx;
        nextNutricionista = fechaProx;
        nextEnfermera = null;
    } else if (risk === "MODERADO" || risk === "ALTO") {
        const months = risk === "MODERADO" ? 6 : 3;
        const fechaProx = new Date(baseDate);
        fechaProx.setMonth(fechaProx.getMonth() + months);

        if (tipoUltimo === "ENFERMERA") {
            nextMedico = fechaProx;
            nextNutricionista = fechaProx;
            nextEnfermera = null;
        } else if (tipoUltimo === "MEDICO") {
            nextEnfermera = fechaProx;
            nextMedico = null;
            nextNutricionista = null;
        }
    }

    return {
        medico: nextMedico ? admin.firestore.Timestamp.fromDate(nextMedico) : null,
        enfermera: nextEnfermera ? admin.firestore.Timestamp.fromDate(nextEnfermera) : null,
        nutricionista: nextNutricionista ? admin.firestore.Timestamp.fromDate(nextNutricionista) : null,
        basedOn: {
            lastDate: fechaUltima,
            lastType: tipoUltimo
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
}

// --- 4) TRIGGER ONWRITE ---
export const onEncounterWrite = functions.firestore
    .document('patients/{patientId}/encounters/{encounterId}')
    .onWrite(async (change, context) => {
        const { patientId } = context.params;
        const patientDoc = await db.collection('patients').doc(patientId).get();
        if (!patientDoc.exists) return null;

        const patientData = patientDoc.data();
        const risk = (patientData?.riskLevel || "").toUpperCase();
        
        if (!["BAJO", "MODERADO", "ALTO"].includes(risk)) {
            return null;
        }

        const dates = await getLatestDates(patientId);
        const nextControls = computeNextControls(risk, dates);

        if (nextControls) {
            return db.collection('patients').doc(patientId).update({ nextControls });
        }
        return null;
    });

// --- 5) BATCH RECALC (HTTP) ---
export const batchRecalculateControls = functions.https.onRequest(async (req, res) => {
    const patients = await db.collection('patients').get();
    const batch = db.batch();

    for (const doc of patients.docs) {
        const risk = (doc.data().riskLevel || "").toUpperCase();
        if (!["BAJO", "MODERADO", "ALTO"].includes(risk)) continue;

        const dates = await getLatestDates(doc.id);
        const nextControls = computeNextControls(risk, dates);
        if (nextControls) {
            batch.update(doc.ref, { nextControls });
        }
    }

    await batch.commit();
    res.status(200).send("Recálculo completado.");
});
*/
