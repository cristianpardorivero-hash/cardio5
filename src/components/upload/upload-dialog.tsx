
'use client';

import * as React from "react";
import * as XLSX from "xlsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Tabs, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Upload,
  File as FileIcon,
  X,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

import { useFirestore, useUser } from "@/firebase";
import { collection, doc, serverTimestamp, setDoc, updateDoc, writeBatch, getDocs, query, where, documentId, getDoc, collectionGroup, waitForPendingWrites } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";
import type { Encounter, Patient, PatientPII, PatientClinicalSummary, PatientMetadata } from "@/lib/types";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { computeClinicalStatus } from "@/lib/clinical-computations";
import { getPatientId } from "@/lib/hash-utils";
import { Progress } from "../ui/progress";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const normalizeHeader = (s: string | undefined): string => 
  String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\u00BA\u00B0]/g, "").replace(/[-_/]+/g, " ").replace(/\s+/g, " ").trim();

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string): any => {
    const normalizedExpected = normalizeHeader(expectedHeader);
    
    // 1. Diccionario de Alias estrictos (para columnas que cambian nombres o abrevian)
    const aliases: Record<string, string[]> = {
        "paciente": ["paciente"],
        "f atencion": ["f atencion", "fecha atencion", "fecha ingreso"],
        "funcionario": ["funcionario", "nombre profesional", "profesional", "nombre medico", "medico", "nombre del funcionario", "medico tratante", "profesional cargo", "nombrefuncionario", "nombreprofesional", "responsable", "ejecutante", "realizado por", "rut paciente prestador"],
        "tipo funcionario": ["tipo funcionario", "estamento", "titulo", "profesion", "calidad juridica", "tipo-funcionario", "cargo"],
        "sexo": ["sexo"],
        "edad expresada en anos": ["edad expresada en años", "edad", "edad expresada en anos"],
        "riesgo cardiovascular": ["riesgo cardiovascular", "riesgo cv"],
        "resultado hemoglobina glicosilada": ["resultado hemoglobina glicosilada", "hemoglobina glicosilada", "hba1c"],
        "presion arterial sistolica": ["presión arterial sistólica", "presion arterial sistolica", "pas"],
        "presion arterial diastolica": ["presión arterial diastólica", "presion arterial diastolica", "pad"],
        "medicamentos": ["medicamentos", "farmacos"],
        "diabetes": ["diabetes", "dm2", "diabetico"],
        "hipertension": ["hipertension", "hta"],
        "dislipidemia": ["dislipidemia", "dlp"],
        "obesidad": ["obesidad", "obeso"],
        "diagnosticos": ["diagnosticos", "diagnostico 1 cie10"],
        "fecha ultimo electrocardiograma": ["fecha último electrocardiograma", "fecha ecg", "fecha electro"],
        "fecha ultimo rac": ["fecha último rac", "fecha rac"],
        "colesterol total": ["colesterol total"],
        "trigliceridos": ["triglicéridos mg dl", "trigliceridos"],
        "peso": ["peso kg", "peso", "peso kg"],
        "talla": ["talla cm", "talla", "talla cm"],
        "imc": ["imc"],
        "circunferencia cintura": ["circunferencia de cintura cms", "circunferencia de cintura", "cintura", "perimetro cintura"],
        "estado nutricional": ["estado nutricional"],
        "sedentarismo": ["sedentarismo"],
        "sector": ["sector"],
        "vfg": ["velocidad de filtración glomerular vfg", "velocidad de filtracion glomerular", "vfg"],
        "pauta de deteccion de enfermedad renal cronica": ["enfermedad renal cronica pauta de deteccion", "erc", "etapa renal", "enfermedad renal cronica", "pauta de deteccion de enfermedad renal cronica"],
        "antecedentes de infarto iam": ["antecedentes de infarto iam", "infarto", "iam"],
        "accidente cerebro vascular isquemico": ["accidente cerebro vascular isquémico", "acv isquemico"],
        "accidente cerebro vascular hemorragico": ["accidente cerebro vascular hemorragico", "acv hemorragico"],
        "tabaco": ["tabaquismo", "tabaco"],
        "insulina": ["insulina"],
        "retinopatia diabetica": ["retinopatía diabética", "retinopatia"],
        "vigencia fondo de ojo": ["vigencia fondo de ojo", "vigencia fondo ojo", "ultimo fondo ojo", "fecha fondo ojo", "fondo de ojo", "vigencia fondo de ojo", "fondo ojo", "fo", "retinografia"],
        "rac": ["razón albúmina creatinina rac", "albuminuria", "rac", "razon albumina creatinina (rac)", "razon albumina creatinina"],
        "creatinina": ["creatinina"],
        "albumina": ["albúmina", "albumina"],
        "colesterol hdl": ["colesterol hdl mg dl", "hdl"],
        "colesterol ldl": ["colesterol ldl mg dl", "ldl"],
        "glicemia": ["glicemia mg dl", "glicemia"],
        "ulcera activa": ["ulcera activa pie diabetico", "ulcera activa"],
        "amputacion vascular": ["paciente amputado pie diabetico", "amputacion", "amputacion vascular"],
        "hipoglicemia 3 episodios en 1 ano": ["hipoglicemia 3 episodios en 1 año", "hipoglicemia"],
        "atencion podologica": ["atencion podologica"],
        "estimacion del riesgo de ulceracion del pie en personas con diabetes": ["estratificación riesgo actual", "categoria pie", "riesgo pie", "estimacion del riesgo de ulceracion del pie en personas con diabetes"],
        "curacion compleja": ["curacion compleja", "curación compleja"],
        "curacion simple ambulatoria": ["curacion simple ambulatoria", "curación simple ambulatoria", "curacion"],
        "toma de muestras": ["toma de muestras", "muestra"],
        "lavado de oidos": ["lavado de oídos", "lavado de oidos", "lavado"],
        "retiro de sutura": ["retiro de sutura", "sutura"],
        "espirometria basal": ["espirometría basal", "espirometria basal", "espirometria"]
    };

    // 2. Búsqueda con prioridad sobre Alias Predefinidos
    const expectedAliases = aliases[normalizedExpected] || [normalizedExpected];
    for (const alias of expectedAliases) {
        const originalKey = rowKeyMap.get(alias);
        if (originalKey !== undefined) return row[originalKey];
    }
    
    // 3. Fallback: buscar si alguna de las llaves contiene el alias (menos restrictivo)
    for (const [normalizedKey, originalKey] of rowKeyMap.entries()) {
        if (expectedAliases.some(alias => normalizedKey.includes(alias))) return row[originalKey];
    }

    return undefined;
};

const parseNumber = (val: any, limit: number = 400): number | null => {
  if (val === null || val === undefined) return null;
  const raw = String(val).trim().replace(/[^\d.,-]/g, "").replace(",", ".");
  if (raw === "" || isNaN(parseFloat(raw))) return null;
  const num = Number(raw);
  if (num > limit) return null; // Filtro biológico para bloquear Fechas Seriales de Excel
  return num;
};


const parseDate = (val: any): string | null => {
  if (val === null || val === undefined) return null;
  
  // Interceptar formato condensado MMYYYY o MYYYY (ej. 122024 -> Ene 2025)
  const s = String(val).trim();
  if ((s.length === 5 || s.length === 6) && /^\d+$/.test(s)) {
      const yearStr = s.slice(-4);
      const monthStr = s.slice(0, s.length - 4);
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
          const d = new Date(year, month - 1, 1, 12, 0, 0); // día 1 a medio día para evitar timezone
          return d.toISOString().split('T')[0];
      }
  }

  // Interceptar formato condensado DDMMYYYY o DMMYYYY (ej. 1042025 -> 2025-04-01, 10042025 -> 2025-04-10)
  if ((s.length === 7 || s.length === 8) && /^\d+$/.test(s)) {
      const yearStr = s.slice(-4);
      const monthStr = s.slice(-6, -4);
      const dayStr = s.slice(0, s.length - 6);
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);
      if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          const d = new Date(year, month - 1, day, 12, 0, 0);
          return d.toISOString().split('T')[0];
      }
  }

  let date: Date | undefined;
  if (typeof val === 'number') {
    date = new Date(Math.round((val - 25569) * 864e5));
  } else if (typeof val === 'string') {
    const s = val.trim();
    // Soporte para DD-MM-YYYY
    const parts = s.split(/[-/]/);
    if (parts.length === 3 && parts[2].length === 4) {
        date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
    } else {
        date = new Date(s);
    }
  } else if (val instanceof Date) {
    date = val;
  }
  if (date && !isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  return null;
};

const parseFootRisk = (val: any): string => {
    if (val === null || val === undefined) return "";
    const s = String(val).trim();
    if (s === "") return "";
    
    // Filtro estricto: Si parece un indicador de ERC (etapa renal), lo ignoramos
    // Generalmente G1, G2, G3, G3a, G3b, G4, G5
    const renalPattern = /^G[1-5][ab]?$/i;
    if (renalPattern.test(s)) return "";

    const sLower = s.toLowerCase();
    if (s.startsWith("0") || sLower.includes("bajo")) return "0. Riesgo Bajo";
    if (s.startsWith("1") || sLower.includes("moderado")) return "1. Riesgo Moderado";
    if (s.startsWith("2") || sLower.includes("alto")) return "2. Riesgo Alto";
    if (s.startsWith("3") || sLower.includes("máximo") || sLower.includes("maximo")) return "3. Riesgo Máximo";
    if (s.startsWith("4") || sLower.includes("no aplica")) return "4. No Aplica";
    
    // Si no contiene ninguna de las palabras clave de riesgo de pie, devolver vacio
    const footKeywords = ["riesgo", "ulcera", "pie", "diabetes", "moderado", "alto", "máximo", "maximo", "bajo"];
    if (!footKeywords.some(kw => sLower.includes(kw))) return "";

    return s;
};

const normalizeRut = (rut: string): string | null => {
    if (!rut) return null;
    // Extraer solo la primera palabra/bloque (el RUT) para evitar que nombres con 'K' contaminen el ID
    const firstPart = String(rut).trim().split(/\s+/)[0];
    let r = firstPart.toUpperCase().replace(/[^0-9K]/g, '');
    return r || null;
};


const isAffirmative = (val: any): boolean => {
    if (!val) return false;
    const s = normalizeHeader(String(val)).trim();
    if (s === 'no' || s === 'falso' || s === 'false' || s === '0' || s === '' || s === 'n a' || s === 'na' || s === 'nd' || s === 'sin dato' || s === 'negativo' || s === 'ninguno' || s === 'ausente') return false;
    return s.length > 0;
};

const normalizeSector = (val: any): "Azul" | "Rojo" | "Amarillo" | "Sin Sector" => {
    if (!val) return "Sin Sector";
    const s = String(val).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (s.includes("azul")) return "Azul";
    if (s.includes("rojo")) return "Rojo";
    if (s.includes("amarillo")) return "Amarillo";
    return "Sin Sector";
};

const findBestSheet = (workbook: XLSX.WorkBook): string => {
    // 1. Priorizar nombres conocidos
    const priority = ["PIE", "PACIENTE", "REPORTE", "TARJETON", "GENERAL"];
    for (const name of priority) {
        if (workbook.SheetNames.includes(name)) return name;
    }
    
    // 2. Si hay solo una hoja, usar esa
    if (workbook.SheetNames.length === 1) return workbook.SheetNames[0];

    // 3. Buscar la hoja con más celdas de datos
    let bestSheet = workbook.SheetNames[0];
    let maxCells = 0;
    
    workbook.SheetNames.forEach(name => {
        const sheet = workbook.Sheets[name];
        const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1:A1');
        const cells = (range.e.r - range.s.r + 1) * (range.e.c - range.s.c + 1);
        if (cells > maxCells) {
            maxCells = cells;
            bestSheet = name;
        }
    });
    
    return bestSheet;
};

type ImportType = 'Tarjetero' | 'Pie Diabético' | 'Podología' | 'Procedimientos' | 'Manual' | 'Desconocido';

const detectImportType = (row: any): ImportType => {
    if (!row) return 'Manual';
    const keys = Object.keys(row).map(k => normalizeHeader(k));
    
    const podologiaKeywords = ['onicectomia', 'desbastado', 'podologica', 'helotomia', 'asepsia', 'fomentacion', 'pulido'];
    const procedimientoKeywords = ['curacion', 'espirometria', 'electrocardiograma', 'fleboclisis', 'hisopado', 'test visual', 'toma de muestras', 'lavado de oidos', 'sutura'];
    const pieKeywords = ['ulcera', 'amputacion', 'podologica', 'estratificacion riesgo', 'pie diabetico', 'vasculopatia', 'insulina', 'estimacion del riesgo'];
    const tarjeteroKeywords = ['resultado hemoglobina glicosilada', 'presion arterial sistolica', 'hta', 'dm2', 'tarjetero', 'f.atencion', 'funcionario'];

    // Contar matches
    const podoMatches = keys.filter(k => podologiaKeywords.some(kw => k.includes(kw))).length;
    const procMatches = keys.filter(k => procedimientoKeywords.some(kw => k.includes(kw))).length;
    const pieMatches = keys.filter(k => pieKeywords.some(kw => k.includes(kw))).length;
    const tarjeteroMatches = keys.filter(k => tarjeteroKeywords.some(kw => k.includes(kw))).length;

    if (tarjeteroMatches >= 3) return 'Tarjetero';
    if (pieMatches >= 2) return 'Pie Diabético';
    if (podoMatches >= 1) return 'Podología';
    if (procMatches >= 1) return 'Procedimientos';

    return 'Manual';
};


export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [notes, setNotes] = React.useState("");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [detectedType, setDetectedType] = React.useState<ImportType | null>(null);
  const [manualType, setManualType] = React.useState<ImportType | null>(null);
  const [processingMode, setProcessingMode] = React.useState<'Auto' | 'Manual'>('Auto');
  const [progress, setProgress] = React.useState({ processed: 0, total: 0 });
  const [statusText, setStatusText] = React.useState("");
  const [failedRows, setFailedRows] = React.useState<{rut: string, reason: string}[]>([]);
  const { rules } = useClinicalRules();

  const { user } = useUser();
  const { toast } = useToast();
  const firestore = useFirestore();
  const { patients, refetchPatients } = usePatientsContext();
  const readerRef = React.useRef<FileReader | null>(null);
  const dataRef = React.useRef<any[] | null>(null);

  // Reset de estado al abrir/cerrar el diálogo
  React.useEffect(() => {
    if (!isOpen && !isProcessing) {
      setFile(null);
      setNotes("");
      setDetectedType(null);
      setManualType(null);
      setProcessingMode('Auto');
      dataRef.current = null;
      setProgress({ processed: 0, total: 0 });
      setStatusText("");
      setFailedRows([]);
      if (readerRef.current) {
        readerRef.current.abort();
      }
    }
  }, [isOpen, isProcessing]);
  
  const processAndUpload = async (jsonData: any[]) => {
    if (!user || !jsonData || jsonData.length === 0) return;
    
    setIsProcessing(true);
    setFailedRows([]);
    const rows = jsonData;
    const totalRows = rows.length;
    
    try {
        console.log(`Iniciando importación: ${totalRows} filas en total.`);
        setProgress({ processed: 0, total: totalRows });
        setStatusText("Iniciando registro de importación...");

        if (!file) {
            toast({ variant: "destructive", title: "Error", description: "No se ha seleccionado ningún archivo." });
            return;
        }
    
        const importId = doc(collection(firestore, 'imports')).id;
        await setDoc(doc(firestore, 'imports', importId), {
            id: importId,
            originalFileName: file.name,
            userId: user.uid,
            createdAt: serverTimestamp(),
            status: 'Procesando',
            type: manualType || detectedType || 'Manual',
            totalRows,
            processedRows: 0,
            notes: notes.trim(),
        });

        // Fase 0: Recuperar Identidades Globales de Firestore (para bases de datos grandes > 1000 que no caben en memoria)
        const globalPatientMap: Map<string, string> = new Map();
        setStatusText("Sincronizando base de datos completa...");
        try {
            const piiSnapshot = await getDocs(collectionGroup(firestore, 'pii'));
            piiSnapshot.docs.forEach(d => {
                const data = d.data() as PatientPII;
                const pid = d.ref.parent.parent?.id;
                const r = normalizeRut(data.rut || "");
                if (r && pid) globalPatientMap.set(r, pid);
            });
            console.log(`Base de datos sincronizada: ${globalPatientMap.size} pacientes registrados.`);
        } catch (dbErr: any) {
            console.error("Error al pre-fetch de identidades:", dbErr);
            setStatusText("Error de sincronización. Continuando con datos parciales...");
        }

        // Fase 1: Mapeo y Agrupación (Chunked para no bloquear el UI)
        const patientEncountersMap: Map<string, any[]> = new Map();
        const tempFailedRows: {rut: string, reason: string}[] = [];
        const currentImportType = manualType || detectedType || 'Manual';
        const isTarjetero = currentImportType === 'Tarjetero';
        const isPie = currentImportType === 'Pie Diabético';

        setStatusText("Analizando estructura del archivo...");
        
        const MAPPING_CHUNK_SIZE = 500;
        for (let i = 0; i < rows.length; i += MAPPING_CHUNK_SIZE) {
            const chunk = rows.slice(i, i + MAPPING_CHUNK_SIZE);
            setStatusText(`Analizando filas ${i} a ${Math.min(i + MAPPING_CHUNK_SIZE, rows.length)}...`);
            
            for (const row of chunk) {
                const rowKeyMap = new Map(Object.keys(row).map(k => [normalizeHeader(k), k]));
                
                // Lógica de extracción robusta (especialmente para Pie Diabético con columnas desplazadas)
                let rut: string | null = null;
                let rutFull: string = "";
                let funcionarioName: string = "Sistema (Importación Excel)";
                
                // 1. Intentar descubrir el nombre del funcionario por cabecera genérica primero
                const headerFuncionario = getCell(row, rowKeyMap, "Funcionario");
                if (headerFuncionario && String(headerFuncionario).trim().length > 2) {
                    funcionarioName = String(headerFuncionario).trim();
                }

                if (isPie) {
                    const rowValues = Object.values(row);
                    const namesInRow: {val: string, r: string}[] = [];
                    rowValues.forEach((val: any) => {
                        const r = normalizeRut(String(val || ""));
                        if (r && /^\d+/.test(r)) namesInRow.push({ val: String(val).trim(), r: r });
                    });

                    if (namesInRow.length >= 2) {
                        // En reportes desplazados de Pie Diabético, el primer RUT-like suele ser el profesional
                        // Solo lo usamos como nombre si NO encontramos uno por cabecera y si parece contener texto
                        const candidate = namesInRow[0].val;
                        if (funcionarioName === "Sistema (Importación Excel)" || /^\d+$/.test(funcionarioName.replace(/[^0-9]/g, ''))) {
                             // Si no tenemos nombre o el actual es numérico, intentamos con el primer candidato que tenga letras
                             for (const item of namesInRow) {
                                 const hasLetters = (item.val.match(/[a-zA-Z]/g) || []).length > 3;
                                 if (hasLetters) {
                                     funcionarioName = item.val;
                                     break;
                                 }
                             }
                        }
                        
                        // El RUT del paciente suele ser el último RUT-like en Pie Diabético desplazado
                        rutFull = namesInRow[namesInRow.length - 1].val;
                        rut = namesInRow[namesInRow.length - 1].r;
                    } else if (namesInRow.length === 1) {
                        rutFull = namesInRow[0].val;
                        rut = namesInRow[0].r;
                    } else {
                        rutFull = String(getCell(row, rowKeyMap, "Paciente") || "");
                        rut = normalizeRut(rutFull);
                    }
                } else {
                    rutFull = String(getCell(row, rowKeyMap, "Paciente") || "");
                    rut = normalizeRut(rutFull);
                }

                // Si aún no tenemos un buen nombre, buscamos cualquier celda con letras que no sea el RUT
                if (funcionarioName === "Sistema (Importación Excel)" || /^\d+$/.test(funcionarioName.replace(/[^0-9]/g, ''))) {
                    const candidate = String(getCell(row, rowKeyMap, "Funcionario") || "");
                    if (candidate && (candidate.match(/[a-zA-Z]/g) || []).length > 3) {
                         funcionarioName = candidate;
                    }
                }

                // Limpieza final: Si el nombre del funcionario sigue siendo puramente numérico (ej. un RUT), 
                // lo marcamos como "No registrado" para evitar confusiones en la UI
                if (/^\d+$/.test(funcionarioName.replace(/[^0-9]/g, '')) && funcionarioName.length > 5) {
                    // Si parece un RUT (muchos números), y no tenemos nada mejor:
                    if (funcionarioName === headerFuncionario) {
                         // No hacemos nada, quizás es su ID y el usuario lo prefiere así? 
                         // No, el usuario dijo que NO APARECE EL NOMBRE.
                         funcionarioName = "Profesional (ID: " + funcionarioName + ")";
                    }
                }
                
                if (!rut) {
                    tempFailedRows.push({ rut: rutFull || "Vacío", reason: "RUT inválido o no reconocido" });
                    continue;
                }

                // Verificar existencia global
                const patientId = globalPatientMap.get(rut);
                if (!isTarjetero && !patientId) {
                    tempFailedRows.push({ rut: rutFull, reason: "Paciente no existe (Suba el Tarjetero primero)" });
                    continue;
                }

                const isPodo = currentImportType === 'Podología';
                const isProc = currentImportType === 'Procedimientos';
                const extractedProcedures: string[] = [];
                
                if (isPodo) {
                    const podoProcs = ['Onicectomía Total o Parcial Simple', 'Asepsia inicial', 'Fomentación', 'Desbastado ungueal', 'Resecado de Helomas', 'Resecado Querotósico', 'Despiculización', 'Helotomía', 'Hemisectomía', 'Pulido', 'Masaje Hídrico', 'Onicotomía'];
                    podoProcs.forEach(p => { if (isAffirmative(getCell(row, rowKeyMap, p))) extractedProcedures.push(p); });
                }
                if (isProc) {
                    const procList = ['Curación Compleja', 'Curación Simple Ambulatoria', 'Toma de Muestras', 'Lavado de oídos', 'Retiro de Sutura', 'Espirometría Basal', 'Electrocardiograma'];
                    procList.forEach(p => { if (isAffirmative(getCell(row, rowKeyMap, p))) extractedProcedures.push(p); });
                }

                const encounterDate = parseDate(getCell(row, rowKeyMap, "F.Atención")) || "2026-01-01";
                const encounterData = {
                    fechaAtencion: encounterDate,
                    professional: { name: funcionarioName, type: String(getCell(row, rowKeyMap, "Tipo-Funcionario") || "N/A") },
                    presionSistolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Sistólica")),
                    presionDiastolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Diastólica"), 200),
                    resultadoHemoglobinaGlicosilada: parseNumber(getCell(row, rowKeyMap, "Resultado-Hemoglobina-Glicosilada"), 30),
                    velocidadFiltracionGlomerular: parseNumber(getCell(row, rowKeyMap, "VFG"), 500),
                    riesgoCardiovascular: String(getCell(row, rowKeyMap, "Riesgo Cardiovascular") || "Desconocido"),
                    pesoKg: parseNumber(getCell(row, rowKeyMap, "Peso")),
                    tallaCm: parseNumber(getCell(row, rowKeyMap, "Talla")),
                    imc: parseNumber(getCell(row, rowKeyMap, "IMC")),
                    circunferenciaCintura: parseNumber(getCell(row, rowKeyMap, "Circunferencia Cintura")),
                    estadoNutricional: String(getCell(row, rowKeyMap, "Estado Nutricional") || "").trim(),
                    sedentarismo: String(getCell(row, rowKeyMap, "Sedentarismo") || "").trim(),
                    colesterolTotal: parseNumber(getCell(row, rowKeyMap, "Colesterol Total")),
                    colesterolHDL: parseNumber(getCell(row, rowKeyMap, "Colesterol HDL")),
                    colesterolLDL: parseNumber(getCell(row, rowKeyMap, "Colesterol LDL")),
                    trigliceridos: parseNumber(getCell(row, rowKeyMap, "Trigliceridos")),
                    glicemia: parseNumber(getCell(row, rowKeyMap, "Glicemia")),
                    racStatus: (() => {
                        const val = getCell(row, rowKeyMap, "RAC");
                        return isAffirmative(val);
                    })(),
                    razonAlbuminaCreatinina: parseNumber(getCell(row, rowKeyMap, "RAC"), 10000), 
                    creatinina: parseNumber(getCell(row, rowKeyMap, "Creatinina")),
                    albumina: parseNumber(getCell(row, rowKeyMap, "Albúmina")),
                    fechaUltimoRAC: (() => {
                        const rawDate = parseDate(getCell(row, rowKeyMap, "Fecha Último RAC")) || String(getCell(row, rowKeyMap, "Fecha Último RAC") || "");
                        const hasRacVal = parseNumber(getCell(row, rowKeyMap, "RAC"), 10000) !== null || isAffirmative(getCell(row, rowKeyMap, "RAC"));
                        return hasRacVal && !rawDate ? encounterDate : rawDate;
                    })(),
                    fechaUltimoElectrocardiograma: isAffirmative(getCell(row, rowKeyMap, "Electrocardiograma")) ? encounterDate : (parseDate(getCell(row, rowKeyMap, "Fecha Último Electrocardiograma")) || String(getCell(row, rowKeyMap, "Fecha Último Electrocardiograma") || "")),
                    insulina: isAffirmative(getCell(row, rowKeyMap, "Insulina")),
                    retinopatia: isAffirmative(getCell(row, rowKeyMap, "Retinopatía Diabética")),
                    vigenciaFondoOjo: String(getCell(row, rowKeyMap, "Vigencia Fondo de Ojo") || ""),
                    diabetes: (() => {
                        const cellDiab = String(getCell(row, rowKeyMap, "Diabetes") || "").toLowerCase().trim();
                        if (cellDiab.includes("prediabet")) return "no";
                        if (cellDiab.includes("diabetes") || cellDiab.includes("diabético") || cellDiab === 'si' || cellDiab === 'x' || cellDiab === '1') return "si";
                        return "no";
                    })(),
                    footEvaluation: parseFootRisk(getCell(row, rowKeyMap, "Estimación del Riesgo de Ulceración del Pie en personas con Diabetes") || getCell(row, rowKeyMap, "Estratificación Riesgo Actual") || getCell(row, rowKeyMap, "Categorización Pie") || ""),

                    medications: (() => {
                        const medsNormales = String(getCell(row, rowKeyMap, "Medicamentos") || "").split(',').map(m => m.trim()).filter(m => m !== '');
                        const medsEscaneados: string[] = [];
                        for (const [key, value] of Object.entries(row)) {
                            if (!value) continue;
                            const kLower = String(key).toLowerCase();
                            const vLower = String(value).toLowerCase().trim();
                            const isMedColumn = kLower.includes('enalapril') || kLower.includes('losartan') || kLower.includes('insulina') || kLower.includes('antihipertensivos') || kLower.includes('estatina') || kLower.includes('farmaco') || kLower.includes('medicamento');
                            if (isMedColumn && (vLower !== 'no' && vLower !== '0' && vLower !== 'falso' && vLower !== 'false')) {
                                if (vLower.length > 2 && !['si', 'x', 'v', '1', 'true'].includes(vLower)) medsEscaneados.push(String(value).trim());
                                else medsEscaneados.push(String(key).trim());
                            }
                        }
                        return Array.from(new Set([...medsNormales, ...medsEscaneados]));
                    })(),
                    diagnosticos: (() => {
                        const diagList = String(getCell(row, rowKeyMap, "Diagnosticos") || "").split(',').map(d => d.trim()).filter(d => d !== '');
                        if (isAffirmative(getCell(row, rowKeyMap, "Hipertensión")) || isAffirmative(getCell(row, rowKeyMap, "Hipertension"))) diagList.push("Hipertensión");
                        const cellDiab = String(getCell(row, rowKeyMap, "Diabetes") || "").toLowerCase().trim();
                        if (cellDiab.includes("prediabet")) {
                            diagList.push("Prediabetes");
                        } else if (cellDiab.includes("diabetes") || cellDiab.includes("diabético") || cellDiab === 'si' || cellDiab === 'x' || cellDiab === '1') {
                            diagList.push("Diabetes");
                        }
                        if (isAffirmative(getCell(row, rowKeyMap, "Dislipidemia"))) diagList.push("Dislipidemia");
                        if (isAffirmative(getCell(row, rowKeyMap, "Obesidad"))) diagList.push("Obesidad");
                        if (isAffirmative(getCell(row, rowKeyMap, "Antecedentes de Infarto (IAM)"))) diagList.push("IAM");
                        if (isAffirmative(getCell(row, rowKeyMap, "Accidente Cerebro Vascular Isquémico")) || isAffirmative(getCell(row, rowKeyMap, "Accidente Cerebro Vascular Hemorragico"))) diagList.push("ACV");
                        if (isAffirmative(getCell(row, rowKeyMap, "Insuficiencia Cardíaca")) || isAffirmative(getCell(row, rowKeyMap, "Enfermedad Vascular Periférica"))) diagList.push("Other_ECV");
                        if (isAffirmative(getCell(row, rowKeyMap, "Pauta de detección de Enfermedad Renal Crónica")) || isAffirmative(getCell(row, rowKeyMap, "Nefropatía")) || isAffirmative(getCell(row, rowKeyMap, "Enfermedad Renal Crónica"))) diagList.push("ERC");
                        
                        if (isAffirmative(getCell(row, rowKeyMap, "atencion podologica"))) diagList.push("Atención Podológica");

                        extractedProcedures.forEach(p => diagList.push(p));
                        return Array.from(new Set(diagList));
                    })(),
                    patientName: rutFull.replace(/[0-9-Kk]/g, '').trim() || 'Paciente sin nombre',
                    sexo: String(getCell(row, rowKeyMap, "Sexo") || 'No especificado'),
                    sector: normalizeSector(getCell(row, rowKeyMap, "Sector")),
                    edadAnos: parseNumber(getCell(row, rowKeyMap, "Edad Expresada en Años"), 150),
                    rawImportData: row,
                };

                if (!patientEncountersMap.has(rut)) patientEncountersMap.set(rut, []);
                patientEncountersMap.get(rut)!.push(encounterData);
            }
            setProgress({ processed: i + chunk.length, total: rows.length });
            await new Promise(resolve => setTimeout(resolve, 0));
        }

        setFailedRows(tempFailedRows);
        
        // Fase 1.5: Fusión de Encuentros (Mismo paciente, misma fecha)
        setStatusText("Fusionando registros duplicados...");
        for (const [rut, encs] of patientEncountersMap.entries()) {
            const groupedByDate: Record<string, any[]> = {};
            encs.forEach(e => {
                if (!groupedByDate[e.fechaAtencion]) groupedByDate[e.fechaAtencion] = [];
                groupedByDate[e.fechaAtencion].push(e);
            });

            const mergedList: any[] = [];
            for (const date in groupedByDate) {
                const dayEncs = groupedByDate[date];
                if (dayEncs.length === 1) {
                    mergedList.push(dayEncs[0]);
                    continue;
                }

                // Lógica de Fusión: El primero sirve de base
                const base = { ...dayEncs[0] };
                for (let i = 1; i < dayEncs.length; i++) {
                    const extra = dayEncs[i];
                    
                    // 1. Mejorar el nombre del profesional si el actual es débil (numérico o corto)
                    const baseNameLetters = (base.professional.name.match(/[a-zA-Z]/g) || []).length;
                    const extraNameLetters = (extra.professional.name.match(/[a-zA-Z]/g) || []).length;
                    if (extraNameLetters > baseNameLetters) {
                        base.professional = extra.professional;
                    }

                    // 2. Rellenar vacíos clínicos
                    Object.keys(extra).forEach(key => {
                        const val = (extra as any)[key];
                        const isNullish = val === null || val === undefined || val === "" || val === 0 || (Array.isArray(val) && val.length === 0);
                        if (!isNullish) {
                             const baseVal = (base as any)[key];
                             const baseIsNullish = baseVal === null || baseVal === undefined || baseVal === "" || baseVal === 0 || (Array.isArray(baseVal) && baseVal.length === 0);
                             if (baseIsNullish) {
                                 (base as any)[key] = val;
                             }
                        }
                    });

                    // 3. Unir colecciones (Medicamentos y Diagnósticos)
                    base.medications = Array.from(new Set([...(base.medications || []), ...(extra.medications || [])]));
                    base.diagnosticos = Array.from(new Set([...(base.diagnosticos || []), ...(extra.diagnosticos || [])]));
                    
                    // 4. Preservar la estructura rawImportData (opcional, guardamos el primero o un resumen)
                }
                mergedList.push(base);
            }
            patientEncountersMap.set(rut, mergedList);
        }
        
        // Fase 2: Antecedentes Clínicos
        const existingSummaries = new Map<string, PatientClinicalSummary>();
        const patientRutsToFetch = Array.from(patientEncountersMap.keys());
        const patientIds = patientRutsToFetch.map(rut => globalPatientMap.get(rut) || getPatientId(rut));
        
        setStatusText("Recuperando fichas clínicas...");
        const CH_SIZE = 25;
        for (let i = 0; i < patientIds.length; i += CH_SIZE) {
            const chunk = patientIds.slice(i, i + CH_SIZE);
            await Promise.all(chunk.map(async (pid) => {
                const snap = await getDoc(doc(firestore,`patients/${pid}/clinical`, 'summary'));
                if (snap.exists()) existingSummaries.set(pid, snap.data() as PatientClinicalSummary);
            }));
            setProgress({ processed: i + chunk.length, total: patientIds.length });
        }

        // Fase 3: Batch Upload
        let batch = writeBatch(firestore);
        let opCount = 0;
        const MAX_BATCH_OPS = 200; // Safer conservative limit
        let processedCount = 0;

        for (const rut of patientRutsToFetch) {
            const patientId = globalPatientMap.get(rut) || getPatientId(rut);
            const rawEncounters = patientEncountersMap.get(rut)!;
            const mostRecent = [...rawEncounters].sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
            const firstEnc = rawEncounters[0];
            const patientRef = doc(firestore, "patients", patientId);

            const patientData: any = {
                id: patientId, rut: rut, status: 'Activo',
                lastEncounterDate: mostRecent.fechaAtencion || null,
                updatedAt: serverTimestamp(),
            };

            if (mostRecent.sexo && mostRecent.sexo !== "No especificado") patientData.sexo = mostRecent.sexo;
            if (mostRecent.edadAnos != null) patientData.edadAnos = mostRecent.edadAnos;
            if (firstEnc?.patientName && firstEnc.patientName !== 'Paciente sin nombre') {
                patientData.nombre = firstEnc.patientName;
                batch.set(doc(firestore, `patients/${patientId}/pii`, 'identity'), { rut, nombre: firstEnc.patientName });
                opCount++;
            }
            if (firstEnc?.sector && firstEnc.sector !== 'Sin Sector') patientData.sector = firstEnc.sector;

            const encounters: Encounter[] = rawEncounters.map(re => ({
                ...re,
                id: `enc_${re.fechaAtencion.replace(/-/g, '')}_${String(re.professional.name || 'na').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                patientId: patientId,
                createdAt: serverTimestamp(),
            }));

            const existingSum = existingSummaries.get(patientId);
            const { updatedPatient } = computeClinicalStatus({ ...patientData, riskLevel: 'Desconocido' } as Patient, encounters, rules!, existingSum);
            
            const clinical: PatientClinicalSummary = {
                riskLevel: updatedPatient.riskLevel || 'Desconocido',
                compensationHTA: updatedPatient.compensationHTA || { status: 'Sin Datos', isIndividualized: false },
                compensationDM2: updatedPatient.compensationDM2 || { status: 'Sin Datos', isIndividualized: false },
                medications: updatedPatient.medications || [], comorbidities: updatedPatient.comorbidities || [],
                vigencias: updatedPatient.vigencias || {}, nextControls: updatedPatient.nextControls || null,
                lastVFG: updatedPatient.lastVFG || null, lastLDL: updatedPatient.lastLDL || null,
                retinopatia: updatedPatient.retinopatia || false, insulina: updatedPatient.insulina || false,
                riesgoCardiovascular: updatedPatient.riesgoCardiovascular || null,
            };

            // Commit helper to avoid repetition
            const commitCurrentBatch = async () => {
                if (opCount === 0) return;
                setStatusText(`Guardando pacientes (${processedCount}/${patientRutsToFetch.length})...`);
                let retries = 3;
                while (retries > 0) {
                    try {
                        await batch.commit();
                        await waitForPendingWrites(firestore);
                        break;
                    } catch (error: any) {
                        if (error?.code === 'resource-exhausted' || error?.message?.includes('resource-exhausted')) {
                            console.warn(`Firestore resource-exhausted. Retries left: ${retries - 1}. Waiting...`);
                            await new Promise(r => setTimeout(r, 8000)); // Wait 8s
                            retries--;
                            if (retries === 0) throw error;
                        } else throw error;
                    }
                }
                batch = writeBatch(firestore);
                opCount = 0;
                await new Promise(r => setTimeout(r, 4000)); // 4s mandatory wait
            };

            // First ensure we have space for the patient metadata (patient + clinical)
            if (opCount + 2 > MAX_BATCH_OPS) await commitCurrentBatch();
            
            batch.set(patientRef, patientData, { merge: true });
            batch.set(doc(firestore, `patients/${patientId}/clinical`, 'summary'), clinical);
            opCount += 2;

            // Now add encounters one by one with threshold check
            for (const e of encounters) {
                if (opCount >= MAX_BATCH_OPS) await commitCurrentBatch();
                batch.set(doc(firestore, `patients/${patientId}/encounters`, e.id), e);
                opCount++;
            }

            processedCount++;
            setProgress({ processed: processedCount, total: patientRutsToFetch.length });
        }

        if (opCount > 0) {
             let retries = 3;
             while (retries > 0) {
                 try {
                     await batch.commit();
                     await waitForPendingWrites(firestore);
                     break;
                 } catch (error: any) {
                     if (error?.code === 'resource-exhausted' || error?.message?.includes('resource-exhausted')) {
                         await new Promise(r => setTimeout(r, 5000));
                         retries--;
                         if (retries === 0) throw error;
                     } else throw error;
                 }
             }
        }

        await updateDoc(doc(firestore, 'imports', importId), { status: 'Terminado', processedRows: totalRows });
        toast({ title: "Importación finalizada", description: `Se han procesado ${patientRutsToFetch.length} pacientes exitosamente.` });
        refetchPatients();
        onOpenChange(false);

    } catch (error: any) {
        console.error("Critical Import Error:", error);
        toast({ variant: "destructive", title: "Falla en la importación", description: error.message });
    } finally {
        setIsProcessing(false);
    }
  };

  const handleProcessFile = () => {
    if (!file || isProcessing) return;
    
    setIsProcessing(true);
    setStatusText("Leyendo archivo...");
    
    const reader = new FileReader();
    readerRef.current = reader;
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);
        
        dataRef.current = jsonData;

        const bestType = detectImportType(jsonData[0] || {});
        setDetectedType(bestType);

        if (bestType) {
            setStatusText(`Archivo de tipo ${bestType} detectado.`);
        } else {
            setStatusText("No se pudo detectar el tipo. Seleccione manualmente.");
        }
        setIsProcessing(false);
      } catch (error: any) {
        toast({ variant: "destructive", title: "Error de Lectura", description: error.message });
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      toast({ variant: "destructive", title: "Error de Archivo", description: "No se pudo leer el archivo seleccionado." });
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleConfirmImport = async () => {
    if (!dataRef.current) return;
    processAndUpload(dataRef.current);
  };





  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importación de Datos PSCV</DialogTitle>
          <DialogDescription>
            Suba su archivo Excel para procesar los indicadores de cumplimiento ministerial.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-6 py-4">
            <Tabs value={processingMode} onValueChange={(v) => setProcessingMode(v as 'Auto' | 'Manual')} className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="Auto" className="text-xs font-bold">Análisis Automático</TabsTrigger>
                    <TabsTrigger value="Manual" className="text-xs font-bold">Configuración Manual</TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="space-y-4">
                {processingMode === 'Manual' && !detectedType && (
                    <div className="space-y-2 p-3 bg-amber-50 border border-amber-200 rounded-lg animate-in fade-in slide-in-from-top-1">
                        <Label className="text-[10px] font-bold uppercase text-amber-700">Tipo de Importación Manual</Label>
                        <Tabs value={manualType || 'Manual'} onValueChange={(v) => setManualType(v as ImportType)} className="w-full">
                            <TabsList className="grid w-full grid-cols-5 h-8">
                                <TabsTrigger value="Tarjetero" className="text-[9px] font-bold">Tarjetero</TabsTrigger>
                                <TabsTrigger value="Pie Diabético" className="text-[9px] font-bold">Pie</TabsTrigger>
                                <TabsTrigger value="Podología" className="text-[9px] font-bold">Podo</TabsTrigger>
                                <TabsTrigger value="Procedimientos" className="text-[9px] font-bold">Proc</TabsTrigger>
                                <TabsTrigger value="Manual" className="text-[9px] font-bold">Gral</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </div>
                )}

                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                    <Upload className="w-8 h-8 text-slate-400 mb-2" />
                    <p className="text-sm text-slate-500 font-medium tracking-tight">Seleccionar archivo Excel (.xlsx)</p>
                    {file && file.size > 5 * 1024 * 1024 && (
                        <p className="text-[10px] text-amber-600 font-bold mt-1">⚠️ Archivo grande ({Math.round(file.size / 1024 / 1024)}MB) - Procesamiento optimizado habilitado</p>
                    )}
                    <Input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} accept=".xlsx" />
                </label>
            </div>

            {file && (
                <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/20">
                    <FileIcon className="h-4 w-4 text-primary" />
                    <div className="flex flex-col min-w-0">
                        <span className="text-sm font-bold truncate">{file.name}</span>
                        <span className="text-[10px] text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6 ml-auto" onClick={() => setFile(null)}><X className="h-3 w-3"/></Button>
                </div>
            )}
            <div className="space-y-2">
                <Label className="flex items-center gap-2"><MessageSquare className="h-3 w-3" /> Notas de la carga</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: Reporte de metas Febrero 2026..." className="h-20" />
            </div>
            {isProcessing && (
                <div className="space-y-3 p-4 bg-muted/50 rounded-xl border border-dashed">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                        <span>Progreso de Carga</span>
                        <span>{Math.round((progress.processed / (progress.total || 1)) * 100)}%</span>
                    </div>
                    <Progress value={(progress.processed / (progress.total || 1)) * 100} className="h-2" />
                    <p className="text-[10px] text-center text-primary font-bold animate-pulse uppercase tracking-tighter">{statusText}</p>
                    {failedRows.length > 0 && (
                        <div className="mt-2 p-2 bg-red-50 border border-red-100 rounded text-[9px] text-red-600 max-h-20 overflow-y-auto">
                            <p className="font-bold uppercase mb-1">Filas Ignoradas ({failedRows.length}):</p>
                            <ul className="list-disc pl-3">
                                {failedRows.slice(0, 10).map((f, i) => (
                                    <li key={i}>{f.rut}: {f.reason}</li>
                                ))}
                                {failedRows.length > 10 && <li>... y {failedRows.length - 10} más</li>}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {detectedType && !isProcessing && (
                <div className="p-4 bg-primary/5 rounded-xl border border-primary/20 animate-in fade-in slide-in-from-bottom-2 duration-500">
                    <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">Configuración de Importación</span>
                        <Badge variant="outline" className="font-bold text-[9px] px-1.5 h-4 border-primary/30 text-primary">Sugerencia: {detectedType}</Badge>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase text-muted-foreground">Tipo de Información Detectada</Label>
                            <Tabs 
                                value={manualType || detectedType || 'Manual'} 
                                onValueChange={(v) => setManualType(v as ImportType)}
                                className="w-full"
                            >
                                <TabsList className="grid w-full grid-cols-5 h-9">
                                    <TabsTrigger value="Tarjetero" className="text-[9px] font-bold">Tarjetero</TabsTrigger>
                                    <TabsTrigger value="Pie Diabético" className="text-[9px] font-bold">Pie</TabsTrigger>
                                    <TabsTrigger value="Podología" className="text-[9px] font-bold">Podo</TabsTrigger>
                                    <TabsTrigger value="Procedimientos" className="text-[9px] font-bold">Proc</TabsTrigger>
                                    <TabsTrigger value="Manual" className="text-[9px] font-bold">Gral</TabsTrigger>
                                </TabsList>
                            </Tabs>
                        </div>

                        <p className="text-[11px] text-muted-foreground leading-relaxed bg-white/50 p-2 rounded border border-dashed">
                            {manualType && manualType !== detectedType ? (
                                <span>⚠️ <strong>Modo Manual:</strong> Has cambiado el tipo a <strong>{manualType}</strong>. Se aplicarán estas reglas de mapeo.</span>
                            ) : (
                                <span>El sistema recomienda <strong>{detectedType}</strong>. Verifica que coincida con tu archivo para evitar errores.</span>
                            )}
                        </p>
                    </div>
                </div>
            )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>Cancelar</Button>
          {!detectedType ? (
            <Button onClick={handleProcessFile} disabled={!file || isProcessing} className="font-bold">
                {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                Analizar Archivo
            </Button>
          ) : (
            <Button onClick={handleConfirmImport} disabled={isProcessing} className="font-bold bg-green-600 hover:bg-green-700">
                {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Iniciar Importación
            </Button>
          )}
        </DialogFooter>

      </DialogContent>
    </Dialog>

  );
}
