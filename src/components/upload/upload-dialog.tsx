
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
} from "lucide-react";
import { useFirestore, useUser } from "@/firebase";
import { collection, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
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

const normalizeHeader = (s: string): string => 
  String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\u00BA\u00B0]/g, "").replace(/[-_/]+/g, " ").replace(/\s+/g, " ");

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string): any => {
    const normalizedExpected = normalizeHeader(expectedHeader);
    
    // Mapeos específicos basados en nombres comunes del reporte PSCV
    const directMappings: Record<string, string> = {
        "paciente": "Paciente",
        "f atencion": "F.Atención",
        "funcionario": "Funcionario ",
        "tipo funcionario": "Tipo-Funcionario ",
        "sexo": "Sexo ",
        "edad": "Edad Expresada en Años",
        "riesgo cardiovascular": "Riesgo Cardiovascular",
        "resultado hemoglobina glicosilada": "Resultado-Hemoglobina-Glicosilada",
        "presion arterial sistolica": "Presión Arterial Sistólica",
        "presion arterial diastolica": "Presión Arterial Diastólica",
        "medicamentos": "Medicamentos",
        "diabetes": "Diabetes",
        "hipertension": "Hipertensión",
        "dislipidemia": "Dislipidemia",
        "obesidad": "Obesidad",
        "diagnosticos": "Diagnosticos",
        "fecha ultimo electrocardiograma": "Fecha Último Electrocardiograma",
        "fecha ultimo rac": "Fecha Último RAC",
        "colesterol-total": "Colesterol Total",
        "trigliceridos mg/dl": "Trigliceridos",
        "peso (kg)": "Peso",
        "talla (cm)": "Talla",
        "imc": "IMC",
        "circunferencia de cintura (cms)": "Circunferencia Cintura",
        "estado nutricional": "Estado Nutricional",
        "sedentarismo": "Sedentarismo",
        "sector": "Sector",
        "vfg": "Velocidad de Filtración Glomerular (VFG)",
        "erc": "Pauta de detección de Enfermedad Renal Crónica",
        "etapa renal": "Pauta de detección de Enfermedad Renal Crónica",
        "enfermedad renal": "Pauta de detección de Enfermedad Renal Crónica",
        "iam": "Antecedentes de Infarto (IAM)",
        "acv": "Accidente Cerebro Vascular Isquémico",
        "acv hemorragico": "Accidente Cerebro Vascular Hemorragico",
        "tabaco": "Tabaquismo",
        "insulina": "Insulina",
        "retinopatia diabetica": "Retinopatía Diabética",
        "vigencia fondo ojo": "Vigencia Fondo de Ojo",
        "albuminuria rac": "Razón Albúmina Creatinina (RAC)",
        "resultado-hemoglobina-glicosilada": "Resultado-Hemoglobina-Glicosilada",
        "colesterol ldl": "Colesterol LDL (mg/dl)",
        "ulcera activa": "Ulcera Activa Pie Diabético",
        "amputacion vascular": "Paciente Amputado Pie Diabético"
    };

    const targetKey = directMappings[normalizedExpected];
    if (targetKey && row[targetKey] !== undefined) return row[targetKey];

    for (const [normalizedKey, originalKey] of rowKeyMap.entries()) {
        if (normalizedKey === normalizedExpected) return row[originalKey];
    }
    return undefined;
};

const parseNumber = (val: any, limit: number = 400): number | null => {
  if (val === null || val === undefined) return null;
  const raw = String(val).trim();
  if (raw === "" || isNaN(parseFloat(raw.replace(",", ".")))) return null;
  const num = Number(raw.replace(",", "."));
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

  let date: Date | undefined;
  if (typeof val === 'number') {
    date = new Date(Math.round((val - 25569) * 864e5));
  } else if (typeof val === 'string') {
    date = new Date(val);
  } else if (val instanceof Date) {
    date = val;
  }
  if (date && !isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  return null;
};

const normalizeRut = (rut: string): string | null => {
    if (!rut) return null;
    let r = String(rut).trim().toUpperCase().replace(/[^0-9K]/g, '');
    return r || null;
};

const isAffirmative = (val: any): boolean => {
    if (!val) return false;
    const s = normalizeHeader(String(val));
    if (s === 'no' || s === 'falso' || s === 'false' || s === '0' || s === '') return false;
    // Si la celda tiene cualquier texto que no sea negativo, en estos reportes hospitalarios significa "Positivo" (ej. "  Diabetes", "Hipertensión", "SI", "X")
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

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [notes, setNotes] = React.useState("");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState({ processed: 0, total: 0 });
  const [statusText, setStatusText] = React.useState("");
  const { rules } = useClinicalRules();
  const { user } = useUser();
  const { toast } = useToast();
  const firestore = useFirestore();
  const { patients, refetchPatients } = usePatientsContext();

  const processAndUpload = async (jsonData: any[]) => {
    if (!user || !firestore || !rules || !file) return;

    setIsProcessing(true);
    const totalRows = jsonData.length;
    setProgress({ processed: 0, total: totalRows });
    
    const importId = doc(collection(firestore, 'imports')).id;
    await setDoc(doc(firestore, 'imports', importId), {
        id: importId,
        originalFileName: file.name,
        userId: user.uid,
        createdAt: serverTimestamp(),
        status: 'Procesando',
        totalRows,
        processedRows: 0,
        notes: notes.trim(),
    });

    // Agrupar encuentros por RUT para procesar pacientes únicos
    const patientEncountersMap: Map<string, any[]> = new Map();

    for (const row of jsonData) {
        const rowKeyMap = new Map(Object.keys(row).map(k => [normalizeHeader(k), k]));
        const rutFull = String(getCell(row, rowKeyMap, "Paciente") || "");
        const rut = normalizeRut(rutFull);
        if (!rut) continue;

        const encounterData = {
            fechaAtencion: parseDate(getCell(row, rowKeyMap, "F.Atención")) || "2026-01-01",
            professional: {
                name: String(getCell(row, rowKeyMap, "Funcionario") || "N/A"),
                type: String(getCell(row, rowKeyMap, "Tipo-Funcionario") || "N/A"),
            },
            presionSistolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Sistólica")),
            presionDiastolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Diastólica"), 200),
            resultadoHemoglobinaGlicosilada: parseNumber(getCell(row, rowKeyMap, "Resultado-Hemoglobina-Glicosilada"), 30),
            velocidadFiltracionGlomerular: parseNumber(getCell(row, rowKeyMap, "VFG"), 200),
            riesgoCardiovascular: String(getCell(row, rowKeyMap, "Riesgo Cardiovascular") || "Desconocido"),
            
            // Antropometría y Metabolismo
            pesoKg: parseNumber(getCell(row, rowKeyMap, "Peso")),
            tallaCm: parseNumber(getCell(row, rowKeyMap, "Talla")),
            imc: parseNumber(getCell(row, rowKeyMap, "IMC")),
            circunferenciaCintura: parseNumber(getCell(row, rowKeyMap, "Circunferencia Cintura")),
            estadoNutricional: String(getCell(row, rowKeyMap, "Estado Nutricional") || ""),
            sedentarismo: String(getCell(row, rowKeyMap, "Sedentarismo") || ""),
            
            // Perfil Lipídico
            colesterolTotal: parseNumber(getCell(row, rowKeyMap, "Colesterol Total")),
            colesterolHDL: parseNumber(getCell(row, rowKeyMap, "Colesterol HDL")),
            colesterolLDL: parseNumber(getCell(row, rowKeyMap, "Colesterol LDL")),
            trigliceridos: parseNumber(getCell(row, rowKeyMap, "Trigliceridos")),

            // Indicadores de Complicaciones y Renal (RAC/VFG)
            racStatus: isAffirmative(getCell(row, rowKeyMap, "Razón Albúmina Creatinina (RAC)")),
            racValue: parseNumber(getCell(row, rowKeyMap, "Razón Albúmina Creatinina (RAC)")), 
            footEvaluation: String(getCell(row, rowKeyMap, "Evaluación del Pie Diabético") || ""),
            activeUlcer: isAffirmative(getCell(row, rowKeyMap, "Ulcera Activa Pie Diabético")),
            vascularAmputation: isAffirmative(getCell(row, rowKeyMap, "Paciente Amputado Pie Diabético")),
            
            // Tratamientos e Inyectables
            insulina: isAffirmative(getCell(row, rowKeyMap, "Insulina")),
            retinopatia: isAffirmative(getCell(row, rowKeyMap, "Retinopatía Diabética")),
            vigenciaFondoOjo: String(getCell(row, rowKeyMap, "Vigencia Fondo de Ojo") || ""),

            // Fármacos Dinámicos
            medications: (() => {
                const medsNormales = String(getCell(row, rowKeyMap, "Medicamentos") || "").split(',').map(m => m.trim()).filter(m => m !== '');
                const medsEscaneados: string[] = [];
                for (const [key, value] of Object.entries(row)) {
                    if (!value) continue;
                    const kLower = String(key).toLowerCase();
                    const vLower = String(value).toLowerCase().trim();
                    const isMedColumn = kLower.includes('enalapril') || kLower.includes('losartan') || kLower.includes('insulina') || kLower.includes('antihipertensivos') || kLower.includes('estatina') || kLower.includes('farmaco') || kLower.includes('medicamento');
                    
                    if (isMedColumn && (vLower !== 'no' && vLower !== '0' && vLower !== 'falso' && vLower !== 'false')) {
                        if (vLower.length > 2 && !['si', 'x', 'v', '1', 'true'].includes(vLower)) {
                            medsEscaneados.push(String(value).trim());
                        } else {
                            medsEscaneados.push(String(key).trim());
                        }
                    }
                }
                return Array.from(new Set([...medsNormales, ...medsEscaneados]));
            })(),
            
            diabetes: isAffirmative(getCell(row, rowKeyMap, "Diabetes")),
            hipertension: isAffirmative(getCell(row, rowKeyMap, "Hipertensión")) || isAffirmative(getCell(row, rowKeyMap, "Hipertension")),
            dislipidemia: isAffirmative(getCell(row, rowKeyMap, "Dislipidemia")),
            obesidad: isAffirmative(getCell(row, rowKeyMap, "Obesidad")),
            diagnosticos: (() => {
                const diagList = String(getCell(row, rowKeyMap, "Diagnosticos") || "").split(',').map(d => d.trim()).filter(d => d !== '');
                if (isAffirmative(getCell(row, rowKeyMap, "Antecedentes de Infarto (IAM)"))) diagList.push("IAM");
                if (isAffirmative(getCell(row, rowKeyMap, "Accidente Cerebro Vascular Isquémico")) || 
                    isAffirmative(getCell(row, rowKeyMap, "Accidente Cerebro Vascular Hemorragico"))) diagList.push("ACV");
                if (isAffirmative(getCell(row, rowKeyMap, "Pauta de detección de Enfermedad Renal Crónica")) || 
                    isAffirmative(getCell(row, rowKeyMap, "Nefropatía"))) diagList.push("ERC");
                if (isAffirmative(getCell(row, rowKeyMap, "Tabaquismo"))) diagList.push("Tabaquismo");
                if (isAffirmative(getCell(row, rowKeyMap, "Insuficiencia Cardíaca"))) diagList.push("Other_ECV");
                return Array.from(new Set(diagList));
            })(),
            fechaUltimoElectrocardiograma: parseDate(getCell(row, rowKeyMap, "Fecha Último Electrocardiograma")),
            fechaUltimoRAC: parseDate(getCell(row, rowKeyMap, "Fecha Último RAC")),
            patientName: rutFull.replace(/[0-9-Kk]/g, '').trim() || 'Paciente sin nombre',
            sexo: String(getCell(row, rowKeyMap, "Sexo") || 'No especificado'),
            edadAnos: parseNumber(getCell(row, rowKeyMap, "Edad")),
            sector: normalizeSector(getCell(row, rowKeyMap, "Sector")),
        };

        if (!patientEncountersMap.has(rut)) patientEncountersMap.set(rut, []);
        patientEncountersMap.get(rut)!.push(encounterData);
    }

    const patientRuts = Array.from(patientEncountersMap.keys());
    let batch = writeBatch(firestore);
    let opCount = 0;
    const MAX_OPS_PER_BATCH = 450;
    let processedCount = 0;

    for (const rut of patientRuts) {
        const patientId = getPatientId(rut);
        const existingPatient = (patients as Patient[]).find(p => p.id === patientId);
        const currentRisk = existingPatient?.riskLevel || 'Desconocido';
        
        const patientRef = doc(firestore, 'patients', patientId);
        
        const rawEncounters = patientEncountersMap.get(rut)!;
        const mostRecent = [...rawEncounters].sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
        
        // 1. Root Metadata
        const metadata: PatientMetadata = {
            id: patientId,
            sexo: mostRecent.sexo as any || "No especificado",
            edadAnos: mostRecent.edadAnos || null,
            status: 'Activo',
            lastEncounterDate: mostRecent.fechaAtencion || null,
            sector: mostRecent.sector || "Sin Sector",
            avatarId: `patient-${(Math.floor(Math.random() * 6) + 1)}`,
            updatedAt: serverTimestamp(),
        };

        // 2. PII (Identidad)
        const pii: PatientPII = {
            rut: rut,
            nombre: mostRecent.patientName,
        };

        // 3. Clinical Summary
        const encounters: Encounter[] = rawEncounters.map(re => {
            const datePart = re.fechaAtencion.replace(/-/g, '');
            const profPart = String(re.professional.name || 'na').toLowerCase().replace(/[^a-z0-9]/g, '');
            const detId = `enc_${datePart}_${profPart}`;
            
            return {
                ...re,
                id: detId,
                patientId: patientId,
                createdAt: serverTimestamp(),
            };
        });

        const { updatedPatient } = computeClinicalStatus({ ...metadata, nombre: pii.nombre, riskLevel: currentRisk } as Patient, encounters, rules!);
        
        const clinical: PatientClinicalSummary = {
            riskLevel: updatedPatient.riskLevel || 'Desconocido',
            compensationHTA: updatedPatient.compensationHTA || { status: 'Sin Datos', isIndividualized: false },
            compensationDM2: updatedPatient.compensationDM2 || { status: 'Sin Datos', isIndividualized: false },
            medications: updatedPatient.medications || [],
            comorbidities: updatedPatient.comorbidities || [],
            vigencias: updatedPatient.vigencias || {},
            nextControls: updatedPatient.nextControls || null,
            lastVFG: updatedPatient.lastVFG || null,
            lastLDL: updatedPatient.lastLDL || null,
            // Nuevos campos para reporte rápido
            footEvaluation: updatedPatient.footEvaluation || null,
            activeUlcer: updatedPatient.activeUlcer || false,
            vascularAmputation: updatedPatient.vascularAmputation || false,
            retinopatia: updatedPatient.retinopatia || false,
            insulina: updatedPatient.insulina || false,
            riesgoCardiovascular: updatedPatient.riesgoCardiovascular || null,
        };

        // Calcular operaciones: Metadata(1) + PII(1) + Clinical(1) + Atenciones(N)
        const opsNeeded = 3 + encounters.length;

        // Commit si excede el límite
        if (opCount + opsNeeded > MAX_OPS_PER_BATCH && opCount > 0) {
            await batch.commit();
            batch = writeBatch(firestore);
            opCount = 0;
            // Pausa mínima para estabilidad del stream
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Escrituras
        batch.set(patientRef, metadata);
        batch.set(doc(firestore, `patients/${patientId}/pii`, 'identity'), pii);
        batch.set(doc(firestore, `patients/${patientId}/clinical`, 'summary'), clinical);
        
        encounters.forEach(e => {
            batch.set(doc(firestore, `patients/${patientId}/encounters`, e.id), e);
        });

        opCount += opsNeeded;
        processedCount++;
        
        // Actualizar UI
        setProgress({ processed: processedCount, total: patientRuts.length });
        setStatusText(`Procesando paciente ${processedCount} de ${patientRuts.length}...`);
    }

    // Commits finales
    if (opCount > 0) {
        await batch.commit();
    }

    await updateDoc(doc(firestore, 'imports', importId), { status: 'Terminado', processedRows: totalRows });
    toast({ title: "Importación exitosa", description: `${patientRuts.length} pacientes procesados correctamente.` });
    refetchPatients();
    setIsProcessing(false);
    onOpenChange(false);
  };

  const handleProcessFile = () => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target?.result as ArrayBuffer);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      processAndUpload(XLSX.utils.sheet_to_json(sheet));
    };
    reader.readAsArrayBuffer(file);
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
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-sm text-slate-500 font-medium">Click para seleccionar archivo (.xlsx)</p>
                <Input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} accept=".xlsx" />
            </label>
            {file && (
                <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/20">
                    <FileIcon className="h-4 w-4 text-primary" />
                    <span className="text-sm font-bold truncate">{file.name}</span>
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
                </div>
            )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>Cancelar</Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing} className="font-bold">
              {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isProcessing ? "Procesando..." : "Iniciar Importación"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
