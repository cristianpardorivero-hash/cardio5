"use client";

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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Upload,
  File as FileIcon,
  CheckCircle2,
  Terminal,
  ClipboardPaste,
  X,
} from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";

// --- TIPOS ---
type LogType = "info" | "success" | "warning" | "error";
interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
}

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// --- MAPEO DE COLUMNAS (COMPLETO) ---
const columnMapping: { [excelHeader: string]: string } = {
  // Identificación / contexto
  "Nº": "numero",
  "N°": "numero",
  "F.Atención": "fechaAtencion",
  "Fecha Control": "fechaControl",
  "Rem": "rem",
  "Prestacion": "prestacion",
  "Estable.": "establecimiento",
  "Estable": "establecimiento",
  "Funcionario": "funcionario",
  "Tipo-Funcionario": "tipoFuncionario",
  "Tipo Funcionario": "tipoFuncionario",

  // Paciente / beneficiario
  "Paciente": "nombre",
  "Benef.": "beneficiario",
  "Benef": "beneficiario",
  "Previsión": "prevision",
  "Prevision": "prevision",
  "Clasificación Beneficiario Fonasa": "clasificacionBeneficiarioFonasa",
  "Clasificacion Beneficiario Fonasa": "clasificacionBeneficiarioFonasa",
  "Sexo": "sexo",
  "Edad Expresada en Años": "edadAnos",
  "Edad Expresada en Meses": "edadMeses",
  "Edad Expresada en Días": "edadDias",
  "Edad Expresada en Dias": "edadDias",
  "Familia": "familia",
  "Sector": "sector",

  // Diagnósticos y riesgo
  "Diagnostico 1 (CIE10)": "diagnostico1",
  "Diagnostico 2 (CIE10)": "diagnostico2",
  "Diagnostico 3 (CIE10)": "diagnostico3",
  "Estratificación Riesgo Actual": "estratificacionRiesgoActual",
  "Estratificacion Riesgo Actual": "estratificacionRiesgoActual",
  "Riesgo Cardiovascular": "riesgoCardiovascular",

  // Mediciones / labs
  "Resultado-Hemoglobina-Glicosilada": "resultadoHemoglobinaGlicosilada",
  "Colesterol-Total": "colesterolTotal",
  "Peso (kg)": "pesoKg",
  "Talla (cm)": "tallaCm",
  "Presión Arterial Sistólica": "presionSistolica",
  "Presión Arterial Diastólica": "presionDiastolica",
  "IMC": "imc",
  "Colesterol HDL (mg/dl)": "colesterolHDL",
  "Colesterol LDL (mg/dl)": "colesterolLDL",
  "Circunferencia de Cintura (cms)": "circunferenciaCintura",
  "Triglicéridos mg/dL": "trigliceridos",
  "Trigliceridos mg/dL": "trigliceridos",
  "Glicemia mg/dL": "glicemia",
  "Glicemia Postprandial": "glicemiaPostprandial",
  "Creatinina": "creatinina",
  "Albúmina": "albumina",
  "Albumina": "albumina",
  "Velocidad de Filtración Glomerular (VFG)": "velocidadFiltracionGlomerular",
  "Razón Albúmina Creatinina (RAC)": "razonAlbuminaCreatinina",
  "Razon Albumina Creatinina (RAC)": "razonAlbuminaCreatinina",

  // Fechas clínicas
  "Fecha Último Electrocardiograma": "fechaUltimoElectrocardiograma",
  "Fecha Ultimo Electrocardiograma": "fechaUltimoElectrocardiograma",
  "Fecha Último RAC": "fechaUltimoRAC",
  "Fecha Ultimo RAC": "fechaUltimoRAC",
  "Fecha Último Holter": "fechaUltimoHolter",
  "Fecha Ultimo Holter": "fechaUltimoHolter",

  // Nutrición / amputación / atención
  "Estado Nutricional": "estadoNutricional",
  "Tipo de Amputación en Pié Diabético": "tipoAmputacionPieDiabetico",
  "Tipo de Amputación en Pie Diabético": "tipoAmputacionPieDiabetico",
  "Tipo de Amputacion en Pie Diabetico": "tipoAmputacionPieDiabetico",
  "Tipo de Atención": "tipoAtencion",
  "Tipo de Atencion": "tipoAtencion",

  // ERC / Hearts
  "Pauta de detección de Enfermedad Renal Crónica": "pautaDeteccionEnfermedadRenalCronica",
  "Pauta de deteccion de Enfermedad Renal Cronica": "pautaDeteccionEnfermedadRenalCronica",
  "Usando Protocolo Hearts.": "usandoProtocoloHearts",
  "Usando Protocolo Hearts": "usandoProtocoloHearts",
  "Hipoglicemia (3 Episodios en 1 año)": "hipoglicemiaEpisodios",
  "Vigencia Fondo de Ojo": "vigenciaFondoOjo",

  // Tratamientos / factores / comorbilidades (booleanos)
  "Hipoglicemiantes Orales": "hipoglicemiantesOrales",
  "Enalapril, Losartán": "enalaprilLosartan",
  "Enalapril, Losartan": "enalaprilLosartan",
  "Insulina": "insulina",
  "Estatina": "estatina",
  "Ácido Acetilsalicílico": "acidoAcetilsalicilico",
  "Acido Acetilsalicilico": "acidoAcetilsalicilico",
  "Otros Antihipertensivos": "otrosAntihipertensivos",
  "Sedentarismo": "sedentarismo",
  "Tabaquismo": "tabaquismo",
  "Dislipidemia": "dislipidemia",
  "Obesidad": "obesidad",
  "Hipertensión": "hipertension",
  "Hipertension": "hipertension",
  "Diabetes": "diabetes",
  "Retinopatía Diabética": "retinopatiaDiabetica",
  "Retinopatia Diabetica": "retinopatiaDiabetica",
  "Antecedentes de Infarto (IAM)": "antecedentesInfarto",
  "Ulcera Activa Pie Diabético": "ulceraActivaPieDiabetico",
  "Ulcera Activa Pie Diabetico": "ulceraActivaPieDiabetico",
  "Nefropatía": "nefropatia",
  "Nefropatia": "nefropatia",
  "Enfermedad Arterial Periférica (pulsos)": "enfermedadArterialPeriferica",
  "Enfermedad Arterial Periferica (pulsos)": "enfermedadArterialPeriferica",
  "Paciente Amputado Pie Diabético": "pacienteAmputadoPieDiabetico",
  "Paciente Amputado Pie Diabetico": "pacienteAmputadoPieDiabetico",
  "Neuropatía Diabética Sensitiva": "neuropatiaDiabeticaSensitiva",
  "Neuropatia Diabetica Sensitiva": "neuropatiaDiabeticaSensitiva",
  "Insuficiencia Cardíaca": "insuficienciaCardiaca",
  "Insuficiencia Cardiaca": "insuficienciaCardiaca",
  "Antec. Enf. CardioVascular Aterosclerótica": "antecEnfCardioVascularAterosclerotica",
  "Antec. Enf. CardioVascular Aterosclerotica": "antecEnfCardioVascularAterosclerotica",
  "Sin Complicaciones": "sinComplicaciones",
  "Ulcera Venosa Activa": "ulceraVenosaActiva",
  "Accidente Cerebro Vascular Isquémico": "accidenteCerebroVascularIsquemico",
  "Accidente Cerebro Vascular Isquemico": "accidenteCerebroVascularIsquemico",
  "Accidente Cerebro Vascular Hemorragico": "accidenteCerebroVascularHemorragico",
};

// --------- Helpers robustos ---------
const normalizeHeader = (s: string) =>
  String(s ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // sin acentos
    .replace(/[.\u00BA\u00B0]/g, "") // sin puntos / símbolos raros
    .replace(/[-_/]+/g, " ") // guiones a espacio
    .replace(/\s+/g, " "); // colapsa espacios

const buildRowKeyMap = (row: any) => {
  const m = new Map<string, string>();
  for (const k of Object.keys(row || {})) {
    m.set(normalizeHeader(k), k);
  }
  return m;
};

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string) => {
  const direct = row?.[expectedHeader];
  if (direct !== undefined) return direct;

  const realKey = rowKeyMap.get(normalizeHeader(expectedHeader));
  if (!realKey) return undefined;
  return row?.[realKey];
};

const parseNumber = (val: any) => {
  if (val === null || val === undefined) return undefined;
  const raw = String(val).trim();
  if (raw === "" || raw.toLowerCase() === "nan") return undefined;
  const num = Number(raw.replace(",", "."));
  return Number.isFinite(num) ? num : undefined;
};

// Texto robusto (espacios raros + sin acentos)
const normalizeText = (v: any) =>
  String(v ?? "")
    .replace(/\u00A0/g, " ") // NBSP
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// ✅ Regla: vacío => false. Si coincide con el texto esperado => true.
const isMarked = (cellValue: any, expectedLabel: string) => {
  const v = normalizeText(cellValue);
  if (!v) return false;
  return v === normalizeText(expectedLabel);
};

const formatDateDMY = (date: Date) => {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const parseDate = (val: any) => {
  if (val === null || val === undefined || val === "") return undefined;

  const raw = String(val).trim();
  if (!raw) return undefined;

  let date: Date | undefined;

  // 1) Excel serial REAL (rango válido)
  if (typeof val === "number" && val >= 1 && val <= 60000) {
    date = new Date(Math.round((val - 25569) * 864e5));
  }

  // 2) Año gigante raro: +042025-01-01
  if (!date || isNaN(date.getTime())) {
    const bigYear = raw.match(/^\+0?(\d{2})(\d{4})-(\d{2})-(\d{2})$/);
    if (bigYear) {
      date = new Date(
        parseInt(bigYear[2]),
        parseInt(bigYear[3]) - 1,
        parseInt(bigYear[4])
      );
    }
  }

  // 3) Formatos compactos SOLO números (MMYYYY o DMMYYYY o DDMMYYYY)
  if (!date || isNaN(date.getTime())) {
    if (/^\d{5,8}$/.test(raw)) {
      let day = 1;
      let month: number | undefined;
      let year: number | undefined;

      if (raw.length === 8) {
        day = parseInt(raw.slice(0, 2));
        month = parseInt(raw.slice(2, 4));
        year = parseInt(raw.slice(4, 8));
      } else if (raw.length === 7) {
        day = parseInt(raw.slice(0, 1));
        month = parseInt(raw.slice(1, 3));
        year = parseInt(raw.slice(3, 7));
      } else if (raw.length === 6) {
        month = parseInt(raw.slice(0, 2));
        year = parseInt(raw.slice(2, 6));
      } else if (raw.length === 5) {
        month = parseInt(raw.slice(0, 1));
        year = parseInt(raw.slice(1, 5));
      }

      if (
        year &&
        month &&
        year >= 1900 &&
        year <= 2100 &&
        month >= 1 &&
        month <= 12 &&
        day >= 1 &&
        day <= 31
      ) {
        date = new Date(year, month - 1, day);
      }
    }
  }

  // 4) dd/mm/yyyy o dd-mm-yyyy
  if (!date || isNaN(date.getTime())) {
    const parts = raw.split(/[\/\-]/);
    if (parts.length === 3 && parts[0].length <= 2) {
      const day = parseInt(parts[0]);
      const month = parseInt(parts[1]);
      let year = parseInt(parts[2]);
      if (year < 100) year += 2000;

      if (year && month && day && !isNaN(new Date(year, month - 1, day).getTime())) {
        date = new Date(year, month - 1, day);
      }
    }
  }

  // 5) ISO / fallback
  if (!date || isNaN(date.getTime())) {
    const d2 = new Date(raw);
    if (!isNaN(d2.getTime())) date = d2;
  }

  if (!date || isNaN(date.getTime())) return undefined;

  // 🔴 Formato chileno
  return formatDateDMY(date);
};

// Helper de Timeout
const timeoutPromise = (ms: number, promise: Promise<any>) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout: Firebase tardó demasiado.")), ms);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((reason) => {
        clearTimeout(timer);
        reject(reason);
      });
  });
};

const toStr = (v: any) => {
  if (v === undefined || v === null) return undefined;
  const s = String(v).replace(/\r/g, "").trim();
  return s === "" || s.toLowerCase() === "nan" ? undefined : s;
};

/**
 * Removes properties with `undefined` values from an object.
 * Firestore no permite `undefined`.
 */
function stripUndefined(obj: Record<string, any>): Record<string, any> {
  const newObj: Record<string, any> = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      newObj[key] = obj[key];
    }
  }
  return newObj;
}

const preprocessData = (data: any[]) => {
  if (!data || data.length === 0) return [];
  const headers = Object.keys(data[0]);
  let lastValues: { [key: string]: any } = {};

  return data.map((row) => {
    const newRow = { ...row };
    for (const header of headers) {
      if (
        newRow[header] === undefined ||
        newRow[header] === null ||
        String(newRow[header]).trim() === ""
      ) {
        if (lastValues[header] !== undefined) {
          newRow[header] = lastValues[header];
        }
      } else {
        lastValues[header] = newRow[header];
      }
    }
    return newRow;
  });
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [pastedText, setPastedText] = React.useState("");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const [activeTab, setActiveTab] = React.useState("file");

  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const logsEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (message: string, type: LogType = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [...prev, entry]);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
      setProgress(0);
      setLogs([]);
    }
  };

  // --- LÓGICA PRINCIPAL DE PROCESAMIENTO ---
  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      addLog("No hay conexión con Firebase.", "error");
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);
    addLog("Pre-procesando datos (rellenando celdas vacías)...", "info");
    const preprocessedData = preprocessData(jsonData);
    addLog("Iniciando validación...", "info");

    const cleanData = preprocessedData.filter((row) => {
      const normalizedKeys = Object.keys(row).map((k) => normalizeHeader(k));
      return (
        normalizedKeys.includes("paciente") &&
        row[Object.keys(row).find((k) => normalizeHeader(k) === "paciente") as string]
      );
    });

    if (cleanData.length === 0) {
      addLog(
        "Error: No se encontraron datos válidos. Revisa que el encabezado 'Paciente' exista y tenga valores.",
        "error"
      );
      setIsProcessing(false);
      return;
    }

    addLog(`Datos válidos: ${cleanData.length} filas listas.`, "success");

    const patientsCollection = collection(firestore, "basedatos");
    const BATCH_SIZE = 50;

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
      await new Promise((resolve) => setTimeout(resolve, 100));

      const currentBatchNum = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(cleanData.length / BATCH_SIZE);

      setProgress(Math.round((i / cleanData.length) * 100));
      addLog(`--- Lote ${currentBatchNum}/${totalBatches} ---`, "info");

      const batch = writeBatch(firestore);
      let opsInBatch = 0;
      const chunk = cleanData.slice(i, i + BATCH_SIZE);

      for (const row of chunk) {
        try {
          const rowKeyMap = buildRowKeyMap(row);

          const patientStr = String(getCell(row, rowKeyMap, "Paciente") ?? "").trim();
          const idMatch = patientStr.match(/^(\d+)/);
          const docId = idMatch ? idMatch[1] : null;

          if (!docId) {
            errorCount++;
            continue;
          }

          const mappedRow: any = {};
          for (const [headerName, schemaKey] of Object.entries(columnMapping)) {
            mappedRow[schemaKey] = getCell(row, rowKeyMap, headerName);
          }

          let riesgo = toStr(mappedRow.riesgoCardiovascular);
          if (riesgo === "Moderado") riesgo = "Medio";
          if (!riesgo) riesgo = undefined;
          if (riesgo && !["Bajo", "Medio", "Alto"].includes(riesgo)) riesgo = undefined;

          const sexoRaw = String(mappedRow.sexo || "").trim().toUpperCase();
          const sexo =
            sexoRaw === "M"
              ? "Masculino"
              : sexoRaw === "F"
              ? "Femenino"
              : toStr(mappedRow.sexo) || "No especificado";

          const newData: any = {
            id: docId,
            avatarId: `patient-${(parseInt(docId) % 6) + 1}`,

            // Texto / números / fechas
            numero: toStr(mappedRow.numero),
            fechaAtencion: parseDate(mappedRow.fechaAtencion),
            rem: toStr(mappedRow.rem),
            prestacion: toStr(mappedRow.prestacion),
            establecimiento: toStr(mappedRow.establecimiento),
            funcionario: toStr(mappedRow.funcionario),
            tipoFuncionario: toStr(mappedRow.tipoFuncionario),
            nombre: toStr(mappedRow.nombre),
            beneficiario: toStr(mappedRow.beneficiario),
            prevision: toStr(mappedRow.prevision),
            clasificacionBeneficiarioFonasa: toStr(mappedRow.clasificacionBeneficiarioFonasa),
            sexo,
            edadAnos: parseNumber(mappedRow.edadAnos),
            edadMeses: parseNumber(mappedRow.edadMeses),
            edadDias: parseNumber(mappedRow.edadDias),
            familia: toStr(mappedRow.familia),
            sector: toStr(mappedRow.sector),
            diagnostico1: toStr(mappedRow.diagnostico1),
            diagnostico2: toStr(mappedRow.diagnostico2),
            diagnostico3: toStr(mappedRow.diagnostico3),
            estratificacionRiesgoActual: toStr(mappedRow.estratificacionRiesgoActual),
            riesgoCardiovascular: riesgo,

            resultadoHemoglobinaGlicosilada: parseNumber(mappedRow.resultadoHemoglobinaGlicosilada),
            colesterolTotal: parseNumber(mappedRow.colesterolTotal),
            pesoKg: parseNumber(mappedRow.pesoKg),
            tallaCm: parseNumber(mappedRow.tallaCm),
            presionSistolica: parseNumber(mappedRow.presionSistolica),
            presionDiastolica: parseNumber(mappedRow.presionDiastolica),
            imc: parseNumber(mappedRow.imc),
            colesterolHDL: parseNumber(mappedRow.colesterolHDL),
            colesterolLDL: parseNumber(mappedRow.colesterolLDL),
            circunferenciaCintura: parseNumber(mappedRow.circunferenciaCintura),
            trigliceridos: parseNumber(mappedRow.trigliceridos),
            glicemia: parseNumber(mappedRow.glicemia),
            fechaControl: parseDate(mappedRow.fechaControl),
            glicemiaPostprandial: parseNumber(mappedRow.glicemiaPostprandial),
            creatinina: parseNumber(mappedRow.creatinina),
            albumina: parseNumber(mappedRow.albumina),
            velocidadFiltracionGlomerular: parseNumber(mappedRow.velocidadFiltracionGlomerular),
            razonAlbuminaCreatinina: parseNumber(mappedRow.razonAlbuminaCreatinina),
            fechaUltimoElectrocardiograma: parseDate(mappedRow.fechaUltimoElectrocardiograma),
            fechaUltimoRAC: parseDate(mappedRow.fechaUltimoRAC),
            fechaUltimoHolter: parseDate(mappedRow.fechaUltimoHolter),
            estadoNutricional: toStr(mappedRow.estadoNutricional),
            tipoAmputacionPieDiabetico: toStr(mappedRow.tipoAmputacionPieDiabetico),
            tipoAtencion: toStr(mappedRow.tipoAtencion),
            pautaDeteccionEnfermedadRenalCronica: toStr(mappedRow.pautaDeteccionEnfermedadRenalCronica),
            usandoProtocoloHearts: isMarked(mappedRow.usandoProtocoloHearts, "Usando Protocolo Hearts"),
            hipoglicemiaEpisodios: isMarked(mappedRow.hipoglicemiaEpisodios, "Hipoglicemia (3 Episodios en 1 año)"),
            vigenciaFondoOjo: toStr(mappedRow.vigenciaFondoOjo),

            // ✅ BOOLEANOS por texto exacto (vacío => false, ignora acentos/espacios/mayúsculas)
            hipoglicemiantesOrales: isMarked(mappedRow.hipoglicemiantesOrales, "Hipoglicemiantes Orales"),
            enalaprilLosartan: isMarked(mappedRow.enalaprilLosartan, "Enalapril, Losartán"),
            insulina: isMarked(mappedRow.insulina, "Insulina"),
            estatina: isMarked(mappedRow.estatina, "Estatina"),
            acidoAcetilsalicilico: isMarked(mappedRow.acidoAcetilsalicilico, "Ácido Acetilsalicílico"),
            otrosAntihipertensivos: isMarked(mappedRow.otrosAntihipertensivos, "Otros Antihipertensivos"),
            sedentarismo: isMarked(mappedRow.sedentarismo, "Sedentarismo"),
            tabaquismo: isMarked(mappedRow.tabaquismo, "Tabaquismo"),
            dislipidemia: isMarked(mappedRow.dislipidemia, "Dislipidemia"),
            obesidad: isMarked(mappedRow.obesidad, "Obesidad"),
            hipertension: isMarked(mappedRow.hipertension, "Hipertensión"),
            diabetes: isMarked(mappedRow.diabetes, "Diabetes"),
            retinopatiaDiabetica: isMarked(mappedRow.retinopatiaDiabetica, "Retinopatía Diabética"),
            antecedentesInfarto: isMarked(mappedRow.antecedentesInfarto, "Antecedentes de Infarto (IAM)"),
            ulceraActivaPieDiabetico: isMarked(mappedRow.ulceraActivaPieDiabetico, "Ulcera Activa Pie Diabético"),
            nefropatia: isMarked(mappedRow.nefropatia, "Nefropatía"),
            enfermedadArterialPeriferica: isMarked(
              mappedRow.enfermedadArterialPeriferica,
              "Enfermedad Arterial Periférica (pulsos)"
            ),
            pacienteAmputadoPieDiabetico: isMarked(mappedRow.pacienteAmputadoPieDiabetico, "Paciente Amputado Pie Diabético"),
            neuropatiaDiabeticaSensitiva: isMarked(mappedRow.neuropatiaDiabeticaSensitiva, "Neuropatía Diabética Sensitiva"),
            insuficienciaCardiaca: isMarked(mappedRow.insuficienciaCardiaca, "Insuficiencia Cardíaca"),
            antecEnfCardioVascularAterosclerotica: isMarked(
              mappedRow.antecEnfCardioVascularAterosclerotica,
              "Antec. Enf. CardioVascular Aterosclerótica"
            ),
            sinComplicaciones: isMarked(mappedRow.sinComplicaciones, "Sin Complicaciones"),
            ulceraVenosaActiva: isMarked(mappedRow.ulceraVenosaActiva, "Ulcera Venosa Activa"),
            accidenteCerebroVascularIsquemico: isMarked(
              mappedRow.accidenteCerebroVascularIsquemico,
              "Accidente Cerebro Vascular Isquémico"
            ),
            accidenteCerebroVascularHemorragico: isMarked(
              mappedRow.accidenteCerebroVascularHemorragico,
              "Accidente Cerebro Vascular Hemorragico"
            ),
          };

          const cleanedData = stripUndefined(newData);
          const docRef = doc(patientsCollection, docId);
          batch.set(docRef, cleanedData, { merge: true });
          opsInBatch++;
        } catch (err) {
          addLog(
            `Error procesando fila: ${err instanceof Error ? err.message : "Error desconocido"}`,
            "error"
          );
          errorCount++;
        }
      }

      if (opsInBatch > 0) {
        try {
          addLog(`Subiendo ${opsInBatch} registros...`, "info");
          await timeoutPromise(60000, batch.commit());
          successCount += opsInBatch;
          addLog(`✓ Lote guardado con éxito.`, "success");
        } catch (e: any) {
          errorCount += opsInBatch;
          addLog(`Error en el lote: ${e.message}`, "error");
        }
      }
    }

    setProgress(100);
    const finalMsg = `FIN. Subidos: ${successCount}. Omitidos/Errores: ${errorCount}`;
    addLog(finalMsg, successCount > 0 ? "success" : "error");

    if (successCount > 0) {
      toast({ title: "Carga Finalizada", description: finalMsg });
      refetchPatients();
    } else {
      toast({ variant: "destructive", title: "Carga Fallida", description: finalMsg });
    }
    setIsProcessing(false);
  };

  // --- HANDLER PARA ARCHIVO ---
  const handleProcessFile = () => {
    if (!file) return;
    setIsProcessing(true);
    setLogs([]);
    addLog("Leyendo Excel...", "info");

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: null });
        processAndUpload(jsonData as any[]);
      } catch (error: any) {
        addLog(`Error lectura: ${error.message}`, "error");
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // --- HANDLER PARA TEXTO PEGADO ---
  const handleProcessPaste = () => {
    if (!pastedText.trim()) {
      toast({
        variant: "destructive",
        title: "Vacío",
        description: "Pega los datos del Excel primero.",
      });
      return;
    }
    setIsProcessing(true);
    setLogs([]);
    addLog("Procesando texto pegado...", "info");

    try {
      const rows = pastedText.trim().split("\n");
      if (rows.length < 2) throw new Error("Se necesitan al menos encabezados y una fila de datos.");

      const headers = rows[0].split("\t").map((h) => h.trim());
      const jsonData = rows.slice(1).map((rowStr) => {
        const values = rowStr.split("\t");
        const obj: any = {};
        headers.forEach((header, index) => {
          obj[header] = values[index]?.replace("\r", "").trim() || null;
        });
        return obj;
      });

      addLog(`Se detectaron ${jsonData.length} filas.`, "info");
      processAndUpload(jsonData);
    } catch (e: any) {
      addLog(`Error al procesar texto: ${e.message}`, "error");
      setIsProcessing(false);
    }
  };

  const handleClearPaste = () => {
    setPastedText("");
    toast({ title: "Área de texto limpiada." });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-3xl h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Elige subir el archivo completo o copiar y pegar los datos directamente.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="file" className="flex-1 flex flex-col" onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="file">Subir Archivo Excel</TabsTrigger>
            <TabsTrigger value="paste">Copiar y Pegar Texto</TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="flex-1 space-y-4 py-4">
            {!file ? (
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300 transition-colors">
                <div className="flex flex-col items-center justify-center">
                  <Upload className="w-10 h-10 text-slate-400 mb-2" />
                  <p className="text-sm text-slate-500 font-medium">
                    Click para seleccionar Excel (.xlsx)
                  </p>
                </div>
                <Input type="file" className="hidden" onChange={handleFileChange} accept=".xlsx, .xls" />
              </label>
            ) : (
              <div className="flex items-center justify-between border p-4 rounded-md bg-green-50 border-green-200">
                <div className="flex items-center gap-3">
                  <FileIcon className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="text-sm font-bold text-green-800">{file.name}</p>
                    <p className="text-xs text-green-600">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                {!isProcessing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFile(null)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    Quitar
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="paste" className="flex-1 space-y-4 py-4 h-full">
            <div className="flex flex-col h-full gap-2">
              <div className="flex justify-between items-center">
                <p className="text-xs text-muted-foreground">
                  Abre tu Excel, selecciona las celdas (incluyendo los títulos), copia (Ctrl+C) y pega aquí (Ctrl+V).
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearPaste}
                  disabled={isProcessing || !pastedText}
                >
                  <X className="mr-1 h-3 w-3" />
                  Limpiar
                </Button>
              </div>
              <Textarea
                placeholder={`Pega aquí los datos...`}
                className="flex-1 font-mono text-xs resize-none p-4"
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                disabled={isProcessing}
              />
            </div>
          </TabsContent>
        </Tabs>

        <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-40 font-mono text-xs flex flex-col shadow-inner mt-2">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
            <Terminal className="h-3 w-3 text-slate-400" />
            <span className="text-slate-400 font-bold">Consola</span>
            {isProcessing && <span className="ml-auto text-blue-400">{progress}%</span>}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-2">
            {logs.length === 0 && <span className="text-slate-600 italic">Esperando acción...</span>}
            {logs.map((log) => (
              <div key={log.id} className="flex gap-2">
                <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                <span
                  className={
                    log.type === "error"
                      ? "text-red-400"
                      : log.type === "success"
                      ? "text-green-400"
                      : log.type === "warning"
                      ? "text-yellow-400"
                      : "text-blue-300"
                  }
                >
                  {log.message}
                </span>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cerrar
          </Button>

          {activeTab === "file" ? (
            <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
              {isProcessing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              {isProcessing ? "Procesando Archivo..." : "Cargar Excel"}
            </Button>
          ) : (
            <Button onClick={handleProcessPaste} disabled={!pastedText || isProcessing}>
              {isProcessing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ClipboardPaste className="mr-2 h-4 w-4" />
              )}
              {isProcessing ? "Procesando Texto..." : "Cargar Texto Pegado"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
