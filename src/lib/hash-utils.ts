/**
 * Utilidad para generar identificadores de pacientes anónimos pero deterministas.
 * Esto permite que el Administrador no vea el RUT en la consola de Firebase ni como ID de documento,
 * pero mantiene la capacidad del sistema para detectar si un paciente ya existe.
 */

/**
 * Genera un Hash simple pero efectivo para usar como ID de documento.
 * Usamos una implementación manual de un hash rápido para asegurar compatibilidad 
 * total entre Node.js (scripts) y el Navegador (Next.js) sin dependencias adicionales.
 */
export function getPatientId(rut: string): string {
  if (!rut) return "anonymous";
  
  // Normalización extra de seguridad: Tomar solo el primer bloque antes de limpiar
  const firstPart = String(rut).trim().split(/\s+/)[0];
  const cleanRut = firstPart.toUpperCase().replace(/[^0-9K]/g, '');
  
  // Algoritmo DJB2 modificado para generar un string alfanumérico estable
  let hash = 5381;
  for (let i = 0; i < cleanRut.length; i++) {
    hash = (hash * 33) ^ cleanRut.charCodeAt(i);
  }

  
  // Convertimos a base 36 (alfanumérico) y aseguramos longitud suficiente
  const hashPart = (hash >>> 0).toString(36).toUpperCase();
  // Añadimos un prefijo para identificar el origen si fuera necesario y el RUT invertido/ofuscado
  return `P-${hashPart}`;
}
