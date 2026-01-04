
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
import { Loader2, Upload, File as FileIcon, CheckCircle2, Terminal, ClipboardPaste } from "lucide-react";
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

// --- MAPEO DE COLUMNAS ---
const columnMapping: { [key: string]: string } = {
    'F.Atención': 'fechaAtencion',
    'Paciente': 'nombre',
    'Sexo': 'sexo',
    'Edad Expresada en Años': 'edadAnos',
    'Diagnostico 1 (CIE10)': 'diagnostico1',
    'Diagnostico 2 (CIE10)': 'diagnostico2',
    'Diagnostico 3 (CIE10)': 'diagnostico3',
    'Peso (kg)': 'pesoKg',
    'Talla (cm)': 'tallaCm',
    'IMC': 'imc',
    'Presión Arterial Sistólica': 'presionSistolica',
    'Presión Arterial Diastólica': 'presionDiastolica',
    'Colesterol-Total': 'colesterolTotal',
    'Colesterol HDL (mg/dl)': 'colesterolHDL',
    'Colesterol LDL (mg/dl)': 'colesterolLDL',
    'Triglicéridos mg/dL': 'trigliceridos',
    'Glicemia mg/dL': 'glicemia',
    'Riesgo Cardiovascular': 'riesgoCardiovascular',
    'Resultado-Hemoglobina-Glicosilada': 'resultadoHemoglobinaGlicosilada',
    'Creatinina': 'creatinina',
    'Velocidad de Filtración Glomerular (VFG)': 'velocidadFiltracionGlomerular',
    'Razón Albúmina Creatinina (RAC)': 'razonAlbuminaCreatinina',
    'Pauta de detección de Enfermedad Renal Crónica': 'pautaDeteccionEnfermedadRenalCronica',
    'Usando Protocolo Hearts.': 'usandoProtocoloHearts',
    'Hipoglicemia (3 Episodios en 1 año)': 'hipoglicemiaEpisodios',
    'Vigencia Fondo de Ojo': 'vigenciaFondoOjo',
    'Hipoglicemiantes Orales': 'hipoglicemiantesOrales',
    'Enalapril, Losartán': 'enalaprilLosartan',
    'Insulina': 'insulina',
    'Estatina': 'estatina',
    'Ácido Acetilsalicílico': 'acidoAcetilsalicilico',
    'Otros Antihipertensivos': 'otrosAntihipertensivos',
    'Sedentarismo': 'sedentarismo',
    'Tabaquismo': 'tabaquismo',
    'Dislipidemia': 'dislipidemia',
    'Obesidad': 'obesidad',
    'Hipertensión': 'hipertension',
    'Diabetes': 'diabetes',
    'Retinopatía Diabética': 'retinopatiaDiabetica',
    'Antecedentes de Infarto (IAM)': 'antecedentesInfarto',
    'Ulcera Activa Pie Diabético': 'ulceraActivaPieDiabetico',
    'Nefropatía': 'nefropatia',
    'Enfermedad Arterial Periférica (pulsos)': 'enfermedadArterialPeriferica',
    'Paciente Amputado Pie Diabético': 'pacienteAmputadoPieDiabetico',
    'Neuropatía Diabética Sensitiva': 'neuropatiaDiabeticaSensitiva',
    'Insuficiencia Cardíaca': 'insuficienciaCardiaca',
    'Antec. Enf. CardioVascular Aterosclerótica': 'antecEnfCardioVascularAterosclerotica',
    'Sin Complicaciones': 'sinComplicaciones',
    'Ulcera Venosa Activa': 'ulceraVenosaActiva',
    'Accidente Cerebro Vascular Isquémico': 'accidenteCerebroVascularIsquemico',
    'Accidente Cerebro Vascular Hemorragico': 'accidenteCerebroVascularHemorragico',
    'Circunferencia de Cintura (cms)': 'circunferenciaCintura',
    'Glicemia Postprandial': 'glicemiaPostprandial',
    'Albúmina': 'albumina',
    'Fecha Último Electrocardiograma': 'fechaUltimoElectrocardiograma',
    'Fecha Último RAC': 'fechaUltimoRAC',
    'Fecha Último Holter': 'fechaUltimoHolter',
    'Estado Nutricional': 'estadoNutricional',
    'Tipo de Amputación en Pié Diabético': 'tipoAmputacionPieDiabetico',
    'Tipo de Atención': 'tipoAtencion',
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

  // Auto-scroll logs
  React.useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (message: string, type: LogType = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    };
    setLogs(prev => [...prev, entry]);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
      setProgress(0);
      setLogs([]);
    }
  };

  // Helper de Timeout
  const timeoutPromise = (ms: number, promise: Promise<any>) => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Timeout: Firebase tardó demasiado."));
      }, ms);
      promise
        .then((value) => { clearTimeout(timer); resolve(value); })
        .catch((reason) => { clearTimeout(timer); reject(reason); });
    });
  };

  // --- LÓGICA PRINCIPAL DE PROCESAMIENTO ---
  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      addLog("No hay conexión con Firebase.", "error");
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);
    addLog("Iniciando validación...", "info");

    const cleanData = jsonData.filter((row) => {
        const rawName = row['Paciente']; 
        return rawName && String(rawName).trim().length > 0;
    });

    if (cleanData.length === 0) {
        addLog("Error: No se encontraron datos válidos. Revisa los encabezados.", "error");
        setIsProcessing(false);
        return;
    }

    addLog(`Datos válidos: ${cleanData.length} filas listas.`, "success");

    const patientsCollection = collection(firestore, "basedatos");
    const BATCH_SIZE = 50; 
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
        await new Promise(resolve => setTimeout(resolve, 50));

        const currentBatchNum = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(cleanData.length / BATCH_SIZE);
        
        setProgress(Math.round((i / cleanData.length) * 100));
        addLog(`--- Lote ${currentBatchNum}/${totalBatches} ---`, "info");

        const batch = writeBatch(firestore);
        let opsInBatch = 0;
        const chunk = cleanData.slice(i, i + BATCH_SIZE);

        for (const row of chunk) {
            try {
                const patientStr = String(row['Paciente'] || '').trim();
                const idMatch = patientStr.match(/^(\d+)/); 
                const docId = idMatch ? idMatch[1] : null;

                if (!docId) { errorCount++; continue; }

                const mappedRow: any = {};
                for (const [headerName, schemaKey] of Object.entries(columnMapping)) {
                    if (row[headerName] !== undefined) {
                        const value = String(row[headerName]).trim();
                         if (value !== '' && value.toLowerCase() !== 'nan') {
                            mappedRow[schemaKey] = value;
                        }
                    }
                }
                
                const parseDate = (val: any) => {
                    if (!val) return undefined;
                    let date;
                    // Handle Excel numeric date format
                    if (typeof val === 'number' && val > 1) {
                        date = new Date(Math.round((val - 25569) * 864e5));
                    } else if (typeof val === 'string') {
                         const parts = val.split(/[\/\-]/);
                        if (parts.length === 3) {
                            const day = parseInt(parts[0], 10);
                            const month = parseInt(parts[1], 10);
                            let year = parseInt(parts[2], 10);
                            if (year < 100) year += 2000;
                            if (year > 1900 && month >=1 && month <=12 && day >= 1 && day <= 31) {
                                date = new Date(year, month - 1, day);
                            }
                        }
                        if (!date || isNaN(date.getTime())) {
                             // Handle ISO-like strings or other parsable formats
                            date = new Date(val); 
                        }
                    } else {
                        date = new Date(val);
                    }
                    
                    return !date || isNaN(date.getTime()) ? undefined : date.toISOString().split('T')[0];
                };

                const parseBoolean = (val: any) => {
                    if (val === undefined || val === null) return undefined;
                    const s = String(val).toLowerCase().trim();
                    if (s === '') return undefined;
                    return ['si', 'sí', '1', 'true'].includes(s);
                };

                const parseNumber = (val: any) => {
                    if (val === null || val === undefined || String(val).trim() === '') return undefined;
                    const num = Number(String(val).replace(',', '.'));
                    return isNaN(num) ? undefined : num;
                };

                let riesgo = mappedRow.riesgoCardiovascular;
                if (riesgo === 'Moderado') riesgo = 'Medio';
                if (riesgo && !['Bajo', 'Medio', 'Alto'].includes(riesgo)) riesgo = undefined;
                
                const sexoRaw = String(mappedRow.sexo || '').trim().toUpperCase();
                const sexo = sexoRaw === 'M' ? 'Masculino' : sexoRaw === 'F' ? 'Femenino' : 'No especificado';
                
                const newData: any = {
                    id: docId,
                    nombre: mappedRow.nombre,
                    fechaAtencion: parseDate(mappedRow.fechaAtencion),
                    sexo: sexo,
                    edadAnos: parseNumber(mappedRow.edadAnos),
                    diagnostico1: mappedRow.diagnostico1,
                    diagnostico2: mappedRow.diagnostico2,
                    diagnostico3: mappedRow.diagnostico3,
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
                    avatarId: `patient-${(parseInt(docId) % 6) + 1}`,
                    resultadoHemoglobinaGlicosilada: parseNumber(mappedRow.resultadoHemoglobinaGlicosilada),
                    creatinina: parseNumber(mappedRow.creatinina),
                    velocidadFiltracionGlomerular: parseNumber(mappedRow.velocidadFiltracionGlomerular),
                    razonAlbuminaCreatinina: parseNumber(mappedRow.razonAlbuminaCreatinina),
                    pautaDeteccionEnfermedadRenalCronica: mappedRow.pautaDeteccionEnfermedadRenalCronica,
                    
                    usandoProtocoloHearts: parseBoolean(mappedRow.usandoProtocoloHearts),
                    hipoglicemiaEpisodios: parseBoolean(mappedRow.hipoglicemiaEpisodios),
                    vigenciaFondoOjo: mappedRow.vigenciaFondoOjo,
                    hipoglicemiantesOrales: parseBoolean(mappedRow.hipoglicemiantesOrales),
                    enalaprilLosartan: parseBoolean(mappedRow.enalaprilLosartan),
                    insulina: parseBoolean(mappedRow.insulina),
                    estatina: parseBoolean(mappedRow.estatina),
                    acidoAcetilsalicilico: parseBoolean(mappedRow.acidoAcetilsalicilico),
                    otrosAntihipertensivos: parseBoolean(mappedRow.otrosAntihipertensivos),
                    sedentarismo: parseBoolean(mappedRow.sedentarismo),
                    tabaquismo: parseBoolean(mappedRow.tabaquismo),
                    dislipidemia: parseBoolean(mappedRow.dislipidemia),
                    obesidad: parseBoolean(mappedRow.obesidad),
                    hipertension: parseBoolean(mappedRow.hipertension),
                    diabetes: parseBoolean(mappedRow.diabetes),
                    retinopatiaDiabetica: parseBoolean(mappedRow.retinopatiaDiabetica),
                    antecedentesInfarto: parseBoolean(mappedRow.antecedentesInfarto),
                    ulceraActivaPieDiabetico: parseBoolean(mappedRow.ulceraActivaPieDiabetico),
                    nefropatia: parseBoolean(mappedRow.nefropatia),
                    enfermedadArterialPeriferica: parseBoolean(mappedRow.enfermedadArterialPeriferica),
                    pacienteAmputadoPieDiabetico: parseBoolean(mappedRow.pacienteAmputadoPieDiabetico),
                    neuropatiaDiabeticaSensitiva: parseBoolean(mappedRow.neuropatiaDiabeticaSensitiva),
                    insuficienciaCardiaca: parseBoolean(mappedRow.insuficienciaCardiaca),
                    antecEnfCardioVascularAterosclerotica: parseBoolean(mappedRow.antecEnfCardioVascularAterosclerotica),
                    sinComplicaciones: parseBoolean(mappedRow.sinComplicaciones),
                    ulceraVenosaActiva: parseBoolean(mappedRow.ulceraVenosaActiva),
                    accidenteCerebroVascularIsquemico: parseBoolean(mappedRow.accidenteCerebroVascularIsquemico),
                    accidenteCerebroVascularHemorragico: parseBoolean(mappedRow.accidenteCerebroVascularHemorragico),

                    circunferenciaCintura: parseNumber(mappedRow.circunferenciaCintura),
                    glicemiaPostprandial: parseNumber(mappedRow.glicemiaPostprandial),
                    albumina: parseNumber(mappedRow.albumina),
                    fechaUltimoElectrocardiograma: parseDate(mappedRow.fechaUltimoElectrocardiograma),
                    fechaUltimoRAC: parseDate(mappedRow.fechaUltimoRAC),
                    fechaUltimoHolter: parseDate(mappedRow.fechaUltimoHolter),
                    estadoNutricional: mappedRow.estadoNutricional,
                    tipoAmputacionPieDiabetico: mappedRow.tipoAmputacionPieDiabetico,
                    tipoAtencion: mappedRow.tipoAtencion,
                };
                
                Object.keys(newData).forEach(key => (newData as any)[key] === undefined && delete (newData as any)[key]);

                const docRef = doc(patientsCollection, docId);
                batch.set(docRef, newData, { merge: true });
                opsInBatch++;

            } catch (err) { 
                addLog(`Error procesando fila: ${err instanceof Error ? err.message : 'Error desconocido'}`, "error");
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
            const jsonData = XLSX.utils.sheet_to_json(sheet);
            processAndUpload(jsonData);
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
          toast({ variant: "destructive", title: "Vacío", description: "Pega los datos del Excel primero." });
          return;
      }
      setIsProcessing(true);
      setLogs([]);
      addLog("Procesando texto pegado...", "info");

      try {
          const rows = pastedText.trim().split('\n');
          if (rows.length < 2) throw new Error("Se necesitan al menos encabezados y una fila de datos.");

          const headers = rows[0].split('\t').map(h => h.trim());
          const jsonData = rows.slice(1).map(rowStr => {
              const values = rowStr.split('\t');
              const obj: any = {};
              headers.forEach((header, index) => {
                  obj[header] = values[index]?.replace('\r', '').trim();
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
                            <p className="text-sm text-slate-500 font-medium">Click para seleccionar Excel (.xlsx)</p>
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
                            <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                                Quitar
                            </Button>
                        )}
                    </div>
                )}
            </TabsContent>

            <TabsContent value="paste" className="flex-1 space-y-4 py-4 h-full">
                <div className="flex flex-col h-full gap-2">
                    <p className="text-xs text-muted-foreground">
                        Abre tu Excel, selecciona las celdas (incluyendo los títulos), copia (Ctrl+C) y pega aquí (Ctrl+V).
                    </p>
                    <Textarea 
                        placeholder="Pega aquí los datos... Ejemplo:
Paciente    Edad    Diabetes
12345678    34      No"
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
                        <span className={
                            log.type === 'error' ? 'text-red-400' :
                            log.type === 'success' ? 'text-green-400' :
                            log.type === 'warning' ? 'text-yellow-400' : 'text-blue-300'
                        }>{log.message}</span>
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
                {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                {isProcessing ? "Procesando Archivo..." : "Cargar Excel"}
             </Button>
          ) : (
             <Button onClick={handleProcessPaste} disabled={!pastedText || isProcessing}>
                {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardPaste className="mr-2 h-4 w-4" />}
                {isProcessing ? "Procesando Texto..." : "Cargar Texto Pegado"}
             </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
