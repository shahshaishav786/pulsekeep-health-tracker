import React, { useState, useRef } from "react";
import { motion } from "motion/react";
import { Upload, FileText, Sparkles, Check, AlertCircle, FileSpreadsheet, RotateCcw } from "lucide-react";
import { ExtractionResult } from "../types";

interface UploadProps {
  token: string;
  onRecordSaved: () => void;
}

const PRESET_REPORTS = [
  {
    title: "Example Blood Panel",
    text: "Patient: John Doe. Date: June 10, 2026.\nGlucose Fasting: 112 mg/dL (Elevated)\nHeart Rate: 72 bpm\nTotal Cholesterol: 215 mg/dL (Borderline High)\nWeight: 84.5 kg.\nPhysician Notes: Fasting glucose is slightly elevated. Recommend monitoring dietary carbohydrate intake and re-testing in 3 months.",
  },
  {
    title: "Example BP & Vitals Check",
    text: "Vitals Record. June 08, 2026.\nBlood Pressure: 135/88 mmHg. Pulse: 68 bpm.\nBody Mass Index: 26.2 (Overweight). Weight: 180 lbs.\nNotes: BP is pre-hypertensive. Patient reports mild stress. Advised low sodium dashboard.",
  },
  {
    title: "Example Thyroid Panel",
    text: "Clinical Labs Report. Patient ID: 902. Date: June 11, 2026.\nThyrotropin (TSH): 1.85 mIU/L (Normal 0.45 - 4.5)\nTriiodothyronine (T3 Total): 142 ng/dL (Normal 80 - 205)\nHeart Rate: 74 bpm\nWeight: 154 lbs\nNotes: Normal thyroid function. Screened during routine wellness checkup.",
  }
];

export default function MedicalReportUpload({ token, onRecordSaved }: UploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileMime, setFileMime] = useState("");
  const [base64Data, setBase64Data] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Parsed and editable state
  const [parsedResult, setParsedResult] = useState<ExtractionResult | null>(null);
  const [editableDate, setEditableDate] = useState(new Date().toISOString().split("T")[0]);
  const [bpSystolic, setBpSystolic] = useState("");
  const [bpDiastolic, setBpDiastolic] = useState("");
  const [bloodSugar, setBloodSugar] = useState("");
  const [sugarType, setSugarType] = useState<"fasting" | "post-prandial" | "random">("fasting");
  const [heartRate, setHeartRate] = useState("");
  const [cholesterol, setCholesterol] = useState("");
  const [weight, setWeight] = useState("");
  const [bmi, setBmi] = useState("");
  const [t3, setT3] = useState("");
  const [tsh, setTsh] = useState("");
  const [notes, setNotes] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (file: File) => {
    setFileName(file.name);
    setFileMime(file.type || "application/octet-stream");
    setError("");

    const reader = new FileReader();
    const nameLower = file.name.toLowerCase();
    
    // Check if the file is PDF or Image
    const isPdf = file.type === "application/pdf" || nameLower.endsWith(".pdf");
    const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(nameLower);
    
    // Check if it's text-based
    const isText = file.type.startsWith("text/") || 
                   nameLower.endsWith(".txt") || 
                   nameLower.endsWith(".csv") || 
                   nameLower.endsWith(".tsv") || 
                   nameLower.endsWith(".json") || 
                   nameLower.endsWith(".xml") || 
                   nameLower.endsWith(".md");

    if (isPdf || isImage) {
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        setBase64Data(base64);
        setPastedText("");
        setFileMime(isPdf ? "application/pdf" : (file.type || "image/png"));
      };
      reader.readAsDataURL(file);
    } else if (isText) {
      reader.onload = () => {
        const text = reader.result as string;
        setPastedText(text);
        setBase64Data("");
        setFileMime("text/plain");
      };
      reader.readAsText(file);
    } else {
      // For any other format, read as Base64 to support potential system/Gemini updates
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        setBase64Data(base64);
        setPastedText("");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!base64Data && !pastedText) {
      setError("Please upload an image report or enter copy-pasted clinical text.");
      return;
    }

    setLoading(true);
    setError("");
    setParsedResult(null);

    try {
      const response = await fetch("/api/health-records/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          fileData: base64Data || undefined,
          mimeType: fileMime || undefined,
          fileName: fileName || "report",
          textContent: pastedText || undefined
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze document.");
      }

      const res: ExtractionResult = data.result;
      setParsedResult(res);

      // Populate form editable states
      if (res.date) {
        setEditableDate(res.date);
      }
      setBpSystolic(res.bloodPressureSystolic?.toString() || "");
      setBpDiastolic(res.bloodPressureDiastolic?.toString() || "");
      setBloodSugar(res.bloodSugar?.toString() || "");
      setSugarType(res.sugarType || "fasting");
      setHeartRate(res.heartRate?.toString() || "");
      setCholesterol(res.cholesterol?.toString() || "");
      setWeight(res.weight?.toString() || "");
      setBmi(res.bmi?.toString() || "");
      setT3(res.t3?.toString() || "");
      setTsh(res.tsh?.toString() || "");
      setNotes(res.notes || "");
    } catch (err: any) {
      setError(err.message || "Failed to analyze with Gemini API. Check your configuration.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveParsedRecord = async () => {
    setLoading(true);
    setError("");
    try {
      const payload = {
        date: editableDate,
        bloodPressureSystolic: bpSystolic ? parseInt(bpSystolic) : undefined,
        bloodPressureDiastolic: bpDiastolic ? parseInt(bpDiastolic) : undefined,
        bloodSugar: bloodSugar ? parseFloat(bloodSugar) : undefined,
        sugarType,
        heartRate: heartRate ? parseInt(heartRate) : undefined,
        cholesterol: cholesterol ? parseInt(cholesterol) : undefined,
        weight: weight ? parseFloat(weight) : undefined,
        bmi: bmi ? parseFloat(bmi) : undefined,
        t3: t3 ? parseFloat(t3) : undefined,
        tsh: tsh ? parseFloat(tsh) : undefined,
        notes,
        source: "extracted",
        sourceFileName: fileName || "Text Upload",
        extractionInsights: parsedResult?.extractionInsights
      };

      const response = await fetch("/api/health-records", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save record.");
      }

      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        setParsedResult(null);
        setFileName("");
        setBase64Data("");
        setPastedText("");
        onRecordSaved();
      }, 2500);

    } catch (err: any) {
      setError(err.message || "Failed to save health record.");
    } finally {
      setLoading(false);
    }
  };

  const loadPreset = (preset: typeof PRESET_REPORTS[0]) => {
    setFileName("example_clinical_report.txt");
    setFileMime("text/plain");
    setPastedText(preset.text);
    setBase64Data("");
    setError("");
  };

  const resetAll = () => {
    setFileName("");
    setFileMime("");
    setBase64Data("");
    setPastedText("");
    setParsedResult(null);
    setError("");
  };

  return (
    <div className="space-y-6" id="report-upload-container">
      {/* Header */}
      <div id="upload-header">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-600 animate-pulse" />
          <span>Gemini Report AI</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Upload any clinical medical report image, diagnostic slip, or copy-paste test details. Gemini reads and plots them automatically.
        </p>
      </div>

      {/* Preset Trials */}
      {!parsedResult && !loading && (
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200" id="presets-panel">
          <p className="text-[10px] font-bold text-slate-400 tracking-wider mb-2">QUICK TEST PRESETS</p>
          <div className="flex flex-wrap gap-2">
            {PRESET_REPORTS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => loadPreset(preset)}
                className="px-3 py-1.5 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs text-slate-700 font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
              >
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                <span>{preset.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic Main Section */}
      {!parsedResult ? (
        <div className="space-y-4" id="upload-stage">
          {/* File Upload Drag & Drop Area */}
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2.5xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              dragActive 
                ? "border-blue-500 bg-blue-50/50" 
                : "border-slate-300 bg-slate-50/20 hover:border-slate-400 hover:bg-slate-50/50"
            }`}
            id="drag-drop-box"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*,application/pdf,text/*,.csv,.doc,.docx,.xls,.xlsx,.json"
              className="hidden"
            />
            <div className="p-4 bg-blue-50 rounded-full text-blue-600 mb-3 border border-blue-100" id="upload-icon-ring">
              <Upload className="w-6 h-6 animate-bounce" />
            </div>
            {fileName ? (
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800">{fileName}</p>
                <p className="text-xs text-slate-500">File attached successfully</p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800">Drag & drop medical report</p>
                <p className="text-xs text-slate-400">Supports PDF, images, raw text files, spreadsheets or other clinical records</p>
              </div>
            )}
          </div>

          {/* Copy Paste Text */}
          <div className="space-y-1" id="text-paste-stage">
            <label className="block text-xs font-bold text-slate-500 tracking-wide">OR COPY-PASTE REPORT PARAGRAPH</label>
            <textarea
              id="report-paste-area"
              value={pastedText}
              onChange={(e) => {
                setPastedText(e.target.value);
                if (e.target.value && !fileName) {
                  setFileName("pasted_report.txt");
                  setFileMime("text/plain");
                }
              }}
              rows={4}
              placeholder="e.g. Glucose fasting level is 94 mg/dL. BP is 120/80 mmHg..."
              className="w-full p-4 bg-slate-50/50 text-slate-800 text-sm font-medium border border-slate-200 rounded-2xl focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-slate-400 font-mono"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-105 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium" id="upload-error">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Button */}
          <div className="flex gap-2">
            {(fileName || pastedText) && (
              <button
                type="button"
                onClick={resetAll}
                className="px-4 py-3 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl font-bold text-sm cursor-pointer transition-colors"
                id="reset-attached-btn"
              >
                Clear
              </button>
            )}
            <button
              onClick={handleAnalyze}
              disabled={loading || (!fileName && !pastedText)}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
              id="start-analysis-btn"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Gemini Clinical extraction...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Extract Vitals & Insights</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* Display Analysis & Edit extracted parameters */
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
          id="analysis-form-stage"
        >
          {/* Status badge */}
          <div className="flex justify-between items-center bg-blue-50 p-4 rounded-2xl border border-blue-100">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-600 rounded-full text-white">
                <Check className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-blue-800">GEMINI AI PARSE OK</p>
                <p className="text-[10px] text-blue-600 font-semibold">Extracted from {fileName}</p>
              </div>
            </div>
            
            <button
              type="button"
              onClick={resetAll}
              className="text-xs text-slate-500 hover:text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>

          {/* Gemini clinical Insights */}
          <div className="bg-slate-50 p-5 rounded-2.5xl border border-slate-200" id="gemini-clinical-analysis">
            <div className="flex items-center gap-1.5 text-blue-600 font-bold text-xs tracking-wide">
              <Sparkles className="w-4 h-4" />
              <span>GEMINI AI CLINICAL REPORT SUMMARY</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed mt-2 italic font-serif">
              "{parsedResult.extractionInsights || "No structured summary commentary generated."}"
            </p>
            <div className="mt-3 p-2 bg-amber-50 text-[10px] text-amber-805 border border-amber-100 rounded-xl leading-snug">
              ⚠️ <strong>Disclaimer:</strong> This overview is powered by artificial intelligence to assist and structure your record ledger. It does not replace a clinician. Always verify findings with your healthcare provider.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-white p-4 border border-slate-200 rounded-2.5xl" id="extracted-fields-editor">
            <p className="col-span-2 text-xs font-bold text-slate-500 tracking-wider">VERIFY & MANUALLY CORRECT EXTRACTED METRICS</p>
            
            {/* Record Date */}
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">RECORD DATE</label>
              <input
                id="record-date"
                type="date"
                value={editableDate}
                onChange={(e) => setEditableDate(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Systolic Blood Pressure */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">BP SYSTOLIC (mmHg)</label>
              <input
                id="bp-systolic"
                type="number"
                placeholder="N/A"
                value={bpSystolic}
                onChange={(e) => setBpSystolic(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Diastolic Blood Pressure */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">BP DIASTOLIC (mmHg)</label>
              <input
                id="bp-diastolic"
                type="number"
                placeholder="N/A"
                value={bpDiastolic}
                onChange={(e) => setBpDiastolic(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Blood Sugar */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">BLOOD SUGAR (mg/dL)</label>
              <input
                id="blood-sugar"
                type="number"
                placeholder="N/A"
                value={bloodSugar}
                onChange={(e) => setBloodSugar(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Sugar state */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">SUGAR TYPE STATUS</label>
              <select
                id="sugar-type-select"
                value={sugarType}
                onChange={(e) => setSugarType(e.target.value as any)}
                className="w-full text-xs font-bold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:ring-1 focus:ring-blue-500 focus:outline-none"
              >
                <option value="fasting">Fasting</option>
                <option value="post-prandial">Post-Prandial</option>
                <option value="random">Random</option>
              </select>
            </div>

            {/* Heart Rate */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">HEART RATE (BPM)</label>
              <input
                id="heart-rate"
                type="number"
                placeholder="N/A"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Cholesterol */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">TOTAL CHOLESTEROL (mg/dL)</label>
              <input
                id="cholesterol"
                type="number"
                placeholder="N/A"
                value={cholesterol}
                onChange={(e) => setCholesterol(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Weight */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">WEIGHT (kg)</label>
              <input
                id="weight-kg"
                type="number"
                placeholder="N/A"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* BMI */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">BODY MASS INDEX (BMI)</label>
              <input
                id="bmi-calc"
                type="number"
                placeholder="N/A"
                value={bmi}
                onChange={(e) => setBmi(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* T3 */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">T3 THYROID (ng/dL)</label>
              <input
                id="t3-val"
                type="number"
                placeholder="N/A"
                value={t3}
                onChange={(e) => setT3(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* TSH */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">TSH THYROID (mIU/L)</label>
              <input
                id="tsh-val"
                type="number"
                placeholder="N/A"
                value={tsh}
                onChange={(e) => setTsh(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Doctor parsed Notes */}
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">DOCUMENTS EXTRACTED CLINICAL NOTES</label>
              <textarea
                id="doc-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full text-sm font-semibold p-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-105 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium" id="save-error">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-semibold" id="save-success">
              <Check className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Medical values saved in your PulseKeep portal successfully!</span>
            </div>
          )}

          {/* Action Save Button */}
          <button
            onClick={handleSaveParsedRecord}
            disabled={loading || saveSuccess}
            className="w-full py-4.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            id="confirm-parsed-save-btn"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save to PulseKeep ledger</span>
              </>
            )}
          </button>
        </motion.div>
      )}
    </div>
  );
}
