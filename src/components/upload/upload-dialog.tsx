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
import { useToast } from "@/hooks/use-toast";
import { Loader2, Upload, File as FileIcon, CheckCircle2 } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapeo exacto de tus columnas del Excel a la Base de Datos
const columnMapping: { [key: string]: string } = {
  "F.Atención": "fechaAtencion",
  Paciente: "pacienteRaw", // aquí viene RUT + Nombre juntos (lo separamos)
  Sexo: "sexo",
  "Edad Expresada en Años": "edadAnos",
  "Diagnostico 1 (CIE10)": "diagnostico1",
  "Diagnostico 2 (CIE10)": "diagnostico2",
  "Diagnostico 3 (CIE10)": "diagnostico3",
  "Peso (kg)": "pesoKg",
  "Talla (cm)": "tallaCm",
  IMC: "imc",
  "Presión Arterial Sistólica": "presionSistolica",
  "Presión Arterial Diastólica": "presionDiastolica",
  "Colesterol-Total": "colesterolTotal",
  "Colesterol HDL (mg/dl)": "colesterolHDL",
  "Colesterol LDL (mg/dl)": "colesterolLDL",
  "Triglicéridos mg/dL": "trigliceridos",
  "Glicemia mg/dL": "glicemia",
  "Riesgo Cardiovascular": "riesgoCardiovascular",
  Tabaquismo: "tabaquismo",
  Hipertensión: "hipertension",
  Diabetes: "diabetes",
  Sedentarismo: "sedentarismo",
  Obesidad: "obesidad",
  Dislipidemia: "dislipidemia",
};

const normText = (v: any) =>
  String(v ?? "")
    .replace(/\u00A0/g, " ") // NBSP
    .replace(/\s+/g, " ")
    .trim();

const findKeyInsensitive = (obj: Record<string, any>, desired: string) => {
  const target = normText(desired).toLowerCase();
  return Object.keys(obj).find((k) => normText(k).toLowerCase() === target);
};

const normalizeRut = (s: string) => {
  const str = normText(s);
  // 12.345.678-9 | 12345678-9 | 12345678-K
  const m = str.match(/(\d{1,2}(?:\.\d{3}){2}-[\dkK]|\d{7,8}-[\dkK])/);
  if (!m) return null;
  return m[1].replace(/\./g, "").toLowerCase(); // 10953343-2
};

const extractNombre = (s: string) => {
  const str = normText(s);
  // quita el rut al inicio si está
  const out = str.replace(
    /^\s*(\d{1,2}(?:\.\d{3}){2}-[\dkK]|\d{7,8}-[\dkK])\s*/i,
    ""
  );
  return normText(out) || undefined;
};

const parseDate = (val: any) => {
  if (!val) return undefined;

  let date: Date;
  if (val instanceof Date) date = val;
  else if (typeof val === "number")
    date = new Date(Math.round((val - 25569) * 864e5)); // Excel serial a JS
  else date = new Date(String(val));

  return isNaN(date.getTime()) ? undefined : date.toISOString().split("T")[0];
};

const parseNumber = (val: any) => {
  if (val === null || val === undefined || val === "") return undefined;
  const num = Number(String(val).replace(",", "."));
  return isNaN(num) ? undefined : num;
};

// Booleanos (enfermedades): soporta "No", vacío, "Sí", "X", etc.
const parseBoolean = (val: any) => {
  const s = normText(val).toLowerCase();
  if (!s) return false;
  if (["no", "0", "false", "n"].includes(s)) return false;
  if (["si", "sí", "1", "true", "x"].includes(s)) return true;
  // Si trae texto tipo "diabetes", "hipertensión", etc. -> true
  return true;
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [statusMessage, setStatusMessage] = React.useState("");
  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.[0]) {
      setFile(event.target.files[0]);
      setProgress(0);
      setStatusMessage("");
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No hay conexión a Firebase.",
      });
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setStatusMessage("Iniciando procesamiento...");

    // 1) Filtrado inicial: quitar filas vacías (Paciente vacío)
    const cleanData = jsonData.filter((row) => {
      const k = findKeyInsensitive(row, "Paciente");
      const raw = k ? row[k] : row["Paciente"];
      return normText(raw).length > 0;
    });

    if (cleanData.length === 0) {
      toast({
        variant: "destructive",
        title: "Archivo vacío",
        description: "No se encontraron pacientes válidos.",
      });
      setIsProcessing(false);
      return;
    }

    const patientsCollection = collection(firestore, "patients");
    const batches: any[] = [];
    let batch = writeBatch(firestore);
    let batchOpCount = 0;

    let successCount = 0;
    let errorCount = 0;

    // 2) Procesamiento por lotes para no congelar la UI
    const CHUNK_SIZE = 50;

    for (let i = 0; i < cleanData.length; i += CHUNK_SIZE) {
      await new Promise((resolve) => setTimeout(resolve, 10));

      const chunk = cleanData.slice(i, i + CHUNK_SIZE);
      const currentProgress = Math.min(
        100,
        Math.round(((i + chunk.length) / cleanData.length) * 100)
      );
      setProgress(currentProgress);
      setStatusMessage(`Procesando fila ${i + 1} a ${i + chunk.length} de ${cleanData.length}...`);

      for (let j = 0; j < chunk.length; j++) {
        const row = chunk[j];

        try {
          // --- Leer “Paciente” (robusto a headers raros)
          const pacienteKey = findKeyInsensitive(row, "Paciente") ?? "Paciente";
          const pacienteRaw = normText(row[pacienteKey]);

          const rut = normalizeRut(pacienteRaw);
          if (!rut) {
            console.warn("Fila sin RUT válido:", pacienteRaw);
            errorCount++;
            continue;
          }

          const nombre = extractNombre(pacienteRaw);

          // --- Mapear columnas (robusto a espacios/nbps en headers)
          const mappedRow: any = { pacienteRaw };
          for (const [excelHeader, schemaKey] of Object.entries(columnMapping)) {
            const rk = findKeyInsensitive(row, excelHeader);
            const value = rk ? row[rk] : row[excelHeader];
            if (value !== undefined) mappedRow[schemaKey] = value;
          }

          // --- Normalizaciones específicas
          let riesgo = normText(mappedRow.riesgoCardiovascular);
          if (riesgo) {
            riesgo = riesgo.charAt(0).toUpperCase() + riesgo.slice(1).toLowerCase();
          }
          if (riesgo === "Moderado") riesgo = "Medio";
          if (!["Bajo", "Medio", "Alto"].includes(riesgo)) riesgo = "Bajo";

          const sexoRaw = normText(mappedRow.sexo).toUpperCase();
          const sexo =
            sexoRaw === "M"
              ? "Masculino"
              : sexoRaw === "F"
                ? "Femenino"
                : "No especificado";

          // --- Objeto final (solo para subir a patients)
          // Nota: esto mantiene tu diseño original: 1 documento por paciente.
          // Si el Excel trae múltiples atenciones por paciente, esto va a dejar “la última” (merge) de varios campos.
          const finalData: any = {
            id: rut,
            nombre,
            fechaAtencion: parseDate(mappedRow.fechaAtencion),
            sexo,
            edadAnos: parseNumber(mappedRow.edadAnos),
            diagnostico1: mappedRow.diagnostico1 ? String(mappedRow.diagnostico1) : undefined,
            diagnostico2: mappedRow.diagnostico2 ? String(mappedRow.diagnostico2) : undefined,
            diagnostico3: mappedRow.diagnostico3 ? String(mappedRow.diagnostico3) : undefined,
            pesoKg: parseNumber(mappedRow.pesoKg),
            tallaCm: parseNumber(mappedRow.tallaCm),
            imc: parseNumber(mappedRow.imc),
            presionSistolica: parseNumber(mappedRow.presionSistolica),
            presionDiastolica: parseNumber(mappedRow.presionDiastolica),
            colesterolTotal: parseNumber(mappedRow.colesterolTotal),
            colesterolHDL: parseNumber(mappedRow.colesterolHDL),
            colesterolLDL: parseNumber(mappedRow.colesterolLDL),
            trigliceridos: parseNumber(mappedRow.trigliceridos),
            glicemia: parseNumber(mappedRow.glicemia),
            riesgoCardiovascular: riesgo,
            tabaquismo: parseBoolean(mappedRow.tabaquismo),
            hipertension: parseBoolean(mappedRow.hipertension),
            diabetes: parseBoolean(mappedRow.diabetes),
            sedentarismo: parseBoolean(mappedRow.sedentarismo),
            obesidad: parseBoolean(mappedRow.obesidad),
            dislipidemia: parseBoolean(mappedRow.dislipidemia),
            avatarId: `patient-${(Math.abs(hashCode(rut)) % 6) + 1}`,
          };

          // eliminar undefined (para evitar fallos de esquema / campos opcionales)
          Object.keys(finalData).forEach(
            (k) => finalData[k] === undefined && delete finalData[k]
          );

          // Validación Zod
          const result = patientSchema.safeParse(finalData);

          if (!result.success) {
            console.warn("Error validación:", rut, result.error);
            errorCount++;
            continue;
          }

          // Escribir a Firestore (merge)
          const docRef = doc(patientsCollection, rut);
          batch.set(docRef, result.data, { merge: true });
          batchOpCount++;
          successCount++;

          // Límite seguro (500)
          if (batchOpCount >= 450) {
            batches.push(batch);
            batch = writeBatch(firestore);
            batchOpCount = 0;
          }
        } catch (err) {
          console.error("Error procesando fila:", err);
          errorCount++;
        }
      }
    }

    if (batchOpCount > 0) batches.push(batch);

    // 3) Subida final (commit secuencial para evitar rate limit)
    setStatusMessage(`Guardando ${successCount} registros en la base de datos...`);
    try {
      for (const b of batches) {
        await b.commit();
      }

      toast({
        title: "Proceso Terminado",
        description: `Se cargaron ${successCount} pacientes. (Errores/Omitidos: ${errorCount})`,
        className: "bg-green-600 text-white",
      });

      refetchPatients();
    } catch (e) {
      console.error(e);
      toast({
        variant: "destructive",
        title: "Error al guardar",
        description: "Falló la conexión con la base de datos.",
      });
    }

    setIsProcessing(false);
    setProgress(100);
    setStatusMessage("¡Listo!");
    setTimeout(() => {
      onOpenChange(false);
      setFile(null);
      setProgress(0);
      setStatusMessage("");
    }, 1200);
  };

  const handleProcessFile = () => {
    if (!file) return;

    setIsProcessing(true);
    setStatusMessage("Leyendo archivo...");
    setProgress(0);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        // JSON robusto: defval evita undefined raros; raw:true conserva números/fechas
        const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: true }) as any[];

        processAndUpload(jsonData);
      } catch (error) {
        console.error(error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "El archivo Excel está dañado o tiene un formato inválido.",
        });
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Selecciona el archivo Excel (.xlsx). El sistema filtrará filas vacías automáticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-6">
          {!isProcessing ? (
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                {file ? (
                  <FileIcon className="w-8 h-8 text-green-600 mb-2" />
                ) : (
                  <Upload className="w-8 h-8 text-slate-400 mb-2" />
                )}
                <p className="text-sm text-slate-500 font-medium">
                  {file ? file.name : "Click para subir archivo"}
                </p>
              </div>
              <Input
                type="file"
                className="hidden"
                onChange={handleFileChange}
                accept=".xlsx, .xls"
              />
            </label>
          ) : (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-slate-500">
                <span>{statusMessage}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-blue-600 h-2.5 rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-2 h-4 w-4" />
            )}
            {isProcessing ? "Procesando..." : "Cargar Datos"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// hash simple para avatarId estable (sin parseInt del rut)
function hashCode(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
