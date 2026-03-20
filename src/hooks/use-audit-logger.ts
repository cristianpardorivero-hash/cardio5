import { useEffect, useCallback } from 'react';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

type AuditAction = 'VIEW_PATIENT' | 'EDIT_PATIENT' | 'DOWNLOAD_REM_P' | 'DELETE_PATIENT' | 'GENERATE_AI_REPORT';

export function useAuditLogger() {
  const logAction = useCallback(async (action: AuditAction, resourceId: string, extraDetails: string = '') => {
    try {
      const auth = getAuth();
      const user = auth.currentUser;
      if (!user) return; // Si no hay usuario, la regla fallará de todos modos

      const db = getFirestore();
      const auditRef = collection(db, 'audit_logs');
      
      await addDoc(auditRef, {
        userId: user.uid,
        userEmail: user.email,
        action,
        resourceId, // RUT, ID del paciente, o "REPORTE_GLOBAL"
        details: extraDetails,
        timestamp: serverTimestamp()
      });
      // Fallar silenciosamente en consola por fines preventivos no bloqueará la UI en producción.
    } catch (e) {
      console.warn('AuditLog warning: Falló la persistencia en trazabilidad. Motivo en red oculta.');
    }
  }, []);

  return { logAction };
}
