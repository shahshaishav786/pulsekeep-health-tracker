import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Clock, FileText, Trash2, HeartPulse, Sparkles, PlusCircle, ChevronDown, ChevronUp, AlertCircle, Droplets, Activity, Weight, Dumbbell } from "lucide-react";
import { HealthRecord } from "../types";

interface DashboardProps {
  token: string;
  records: HealthRecord[];
  onRecordSaved: () => void;
}

export default function Dashboard({ token, records, onRecordSaved }: DashboardProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);

  // Manual Form State
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!date) {
      setError("Please set a record date first.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        date,
        bloodPressureSystolic: bpSystolic ? parseInt(bpSystolic) : undefined,
        bloodPressureDiastolic: bpDiastolic ? parseInt(bpDiastolic) : undefined,
        bloodSugar: bloodSugar ? parseFloat(bloodSugar) : undefined,
        sugarType: bloodSugar ? sugarType : undefined,
        heartRate: heartRate ? parseInt(heartRate) : undefined,
        cholesterol: cholesterol ? parseInt(cholesterol) : undefined,
        weight: weight ? parseFloat(weight) : undefined,
        bmi: bmi ? parseFloat(bmi) : undefined,
        t3: t3 ? parseFloat(t3) : undefined,
        tsh: tsh ? parseFloat(tsh) : undefined,
        notes: notes.trim(),
        source: "manual"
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
        throw new Error(data.error || "Failed to add manual record.");
      }

      // Success
      setShowAddForm(false);
      
      // Clear fields
      setBpSystolic("");
      setBpDiastolic("");
      setBloodSugar("");
      setHeartRate("");
      setCholesterol("");
      setWeight("");
      setBmi("");
      setT3("");
      setTsh("");
      setNotes("");

      onRecordSaved();
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRecordClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent toggling expand collapse details
    setRecordToDelete(id);
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/health-records/${recordToDelete}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (response.ok) {
        onRecordSaved();
      } else {
        const errData = await response.json().catch(() => ({}));
        setError(errData.error || "Failed to remove ledger entry.");
      }
    } catch (err: any) {
      console.error("Delete record fail:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
      setRecordToDelete(null);
    }
  };

  // Extract primary stats from last log (if any exists)
  const lastRecord = records[0];

  // Helper functions to get health status colors
  const getBpStatus = (sys?: number, dia?: number) => {
    if (!sys || !dia) return { label: "No Vitals", bg: "bg-slate-50", text: "text-slate-500", border: "border-slate-200" };
    if (sys < 120 && dia < 80) return { label: "Optimal", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" };
    if (sys < 130 && dia < 80) return { label: "Elevated", bg: "bg-amber-50 md:hover:bg-amber-100/50", text: "text-amber-700", border: "border-amber-200" };
    return { label: "Warning BP", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" };
  };

  const getGlucoseStatus = (val?: number) => {
    if (!val) return { label: "No Glucose", bg: "bg-slate-50", text: "text-slate-500", border: "border-slate-200" };
    if (val < 100) return { label: "Normal", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" };
    if (val < 126) return { label: "Pre-diabetic", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" };
    return { label: "High Glucose", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" };
  };

  const getWeightBmiStatus = (bmi?: number) => {
    if (!bmi) return { label: "No Weight", bg: "bg-slate-50", text: "text-slate-500", border: "border-slate-200" };
    if (bmi < 18.5) return { label: "Underweight", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" };
    if (bmi < 25) return { label: "Optimal BMI", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" };
    return { label: "Overweight", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" };
  };

  const bpStatus = getBpStatus(lastRecord?.bloodPressureSystolic, lastRecord?.bloodPressureDiastolic);
  const glucoseStatus = getGlucoseStatus(lastRecord?.bloodSugar);
  const bmiStatus = getWeightBmiStatus(lastRecord?.bmi);

  return (
    <div className="space-y-6" id="dashboard-container">
      
      {/* Vitals summary cards */}
      <div className="grid grid-cols-3 gap-3" id="vitals-quick-grid">
        {/* Blood Pressure Item */}
        <div className={`p-3 rounded-2.5xl border flex flex-col justify-between transition-colors ${bpStatus.bg} ${bpStatus.border}`} id="bp-vital-card">
          <div className="flex justify-between items-start">
            <span className={`p-1.5 rounded-xl bg-white text-slate-600 ${bpStatus.text}`}><Activity className="w-4 h-4" /></span>
            <span className={`text-[8.5px] font-bold ${bpStatus.text}`}>{bpStatus.label}</span>
          </div>
          <div className="mt-3">
            <p className="text-[10px] text-slate-500 font-bold tracking-tight">BLOOD PRESSURE</p>
            <p className="text-sm font-extrabold text-slate-800 leading-none mt-1">
              {lastRecord?.bloodPressureSystolic && lastRecord?.bloodPressureDiastolic 
                ? `${lastRecord.bloodPressureSystolic}/${lastRecord.bloodPressureDiastolic}`
                : "—"}
              <span className="text-[9px] font-medium text-slate-400 block mt-0.5">mmHg</span>
            </p>
          </div>
        </div>

        {/* Glucose blood sugar Item */}
        <div className={`p-3 rounded-2.5xl border flex flex-col justify-between transition-colors ${glucoseStatus.bg} ${glucoseStatus.border}`} id="sugar-vital-card">
          <div className="flex justify-between items-start">
            <span className={`p-1.5 rounded-xl bg-white text-slate-600 ${glucoseStatus.text}`}><Droplets className="w-4 h-4" /></span>
            <span className={`text-[8.5px] font-bold ${glucoseStatus.text}`}>{glucoseStatus.label}</span>
          </div>
          <div className="mt-3">
            <p className="text-[10px] text-slate-500 font-bold tracking-tight">BLOOD GLUCOSE</p>
            <p className="text-sm font-extrabold text-slate-800 leading-none mt-1">
              {lastRecord?.bloodSugar ? lastRecord.bloodSugar : "—"}
              <span className="text-[9px] font-medium text-slate-400 block mt-0.5">mg/dL</span>
            </p>
          </div>
        </div>

        {/* Body Mass Index weight Item */}
        <div className={`p-3 rounded-2.5xl border flex flex-col justify-between transition-colors ${bmiStatus.bg} ${bmiStatus.border}`} id="bmi-vital-card">
          <div className="flex justify-between items-start">
            <span className={`p-1.5 rounded-xl bg-white text-slate-600 ${bmiStatus.text}`}><Dumbbell className="w-4 h-4" /></span>
            <span className={`text-[8.5px] font-bold ${bmiStatus.text}`}>{bmiStatus.label}</span>
          </div>
          <div className="mt-3">
            <p className="text-[10px] text-slate-500 font-bold tracking-tight">BMI / WEIGHT</p>
            <p className="text-sm font-extrabold text-slate-800 leading-none mt-1">
              {lastRecord?.bmi ? `${lastRecord.bmi} BMI` : lastRecord?.weight ? `${lastRecord.weight} kg` : "—"}
              <span className="text-[9px] font-medium text-slate-400 block mt-0.5">{lastRecord?.weight ? "Recorded" : "Omitted"}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Thyroid summary banner if available */}
      {lastRecord && (lastRecord.t3 !== undefined || lastRecord.tsh !== undefined) && (
        <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2.5xl flex justify-between items-center shadow-2xs" id="thyroid-quick-vitals">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl text-white">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-extrabold tracking-wider uppercase">Extracted Thyroid panel</p>
              <div className="flex gap-4 mt-1">
                {lastRecord.t3 !== undefined && (
                  <div>
                    <span className="text-xs font-bold text-slate-500">T3: </span>
                    <span className="text-sm font-extrabold text-slate-800">{lastRecord.t3}</span> <span className="text-[9px] text-slate-400 font-semibold font-mono">ng/dL</span>
                  </div>
                )}
                {lastRecord.tsh !== undefined && (
                  <div>
                    <span className="text-xs font-bold text-slate-500">TSH: </span>
                    <span className="text-sm font-extrabold text-slate-800">{lastRecord.tsh}</span> <span className="text-[9px] text-slate-400 font-semibold font-mono">mIU/L</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className={`text-[9.5px] font-bold px-2.5 py-1 rounded-lg shadow-3xs uppercase tracking-wide border ${
              lastRecord.tsh !== undefined && (lastRecord.tsh < 0.4 || lastRecord.tsh > 4.5)
                ? "text-rose-700 bg-rose-50 border-rose-250 animate-pulse" 
                : "text-indigo-700 bg-white border-indigo-150"
            }`}>
              {lastRecord.tsh !== undefined && (lastRecord.tsh < 0.4 ? "Low TSH (Hyper)" : lastRecord.tsh > 4.5 ? "High TSH (Hypo)" : "Normal Thyroid")}
            </span>
          </div>
        </div>
      )}

      {/* Manual Add Quick Form Panel */}
      <div id="add-manual-form-wrapper">
        {!showAddForm ? (
          <button
            onClick={() => setShowAddForm(true)}
            className="w-full py-3 bg-white hover:bg-slate-50 border border-dashed border-slate-300 hover:border-slate-400 rounded-2.5xl flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer transition-all active:scale-[0.99] shadow-xs"
            id="open-manual-log-btn"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Manually Log Today's Vitals</span>
          </button>
        ) : (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            onSubmit={handleManualSave}
            className="bg-white border border-slate-200 p-5 rounded-2.5xl space-y-4 shadow-sm"
            id="quick-log-form"
          >
            <div className="flex justify-between items-center" id="manual-form-head">
              <span className="text-xs font-bold text-slate-700 tracking-wider">MANUAL QUICK VITALS LOG</span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
                id="cancel-manual-log-btn"
              >
                Close
              </button>
            </div>

            {error && (
              <div className="p-2.5 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-100 font-medium flex items-center gap-1.5" id="manual-form-error">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3" id="form-grid">
              {/* Date */}
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">DATE OF VITALS</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs font-semibold p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Systolic BP */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">BP SYSTOLIC (mmHg)</label>
                <input
                  type="number"
                  placeholder="e.g. 120"
                  value={bpSystolic}
                  onChange={(e) => setBpSystolic(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Diastolic BP */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">BP DIASTOLIC (mmHg)</label>
                <input
                  type="number"
                  placeholder="e.g. 80"
                  value={bpDiastolic}
                  onChange={(e) => setBpDiastolic(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Blood Sugar */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">BLOOD SUGAR (mg/dL)</label>
                <input
                  type="number"
                  placeholder="e.g. 95"
                  value={bloodSugar}
                  onChange={(e) => setBloodSugar(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Sugar Type */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">GLUCOSE TYPE</label>
                <select
                  value={sugarType}
                  onChange={(e) => setSugarType(e.target.value as any)}
                  className="w-full text-xs font-bold p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="fasting">Fasting</option>
                  <option value="post-prandial">Post-Prandial</option>
                  <option value="random">Random</option>
                </select>
              </div>

              {/* Heart Rate */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">PULSE (bpm)</label>
                <input
                  type="number"
                  placeholder="e.g. 72"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Lipid Cholesterol */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">CHOLESTEROL (mg/dL)</label>
                <input
                  type="number"
                  placeholder="e.g. 190"
                  value={cholesterol}
                  onChange={(e) => setCholesterol(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Weight */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">WEIGHT (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 70.5"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* BMI */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">BMI INDEX</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 21.4"
                  value={bmi}
                  onChange={(e) => setBmi(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* T3 */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">T3 THYROID (ng/dL)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 125"
                  value={t3}
                  onChange={(e) => setT3(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* TSH */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">TSH THYROID (mIU/L)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 1.8"
                  value={tsh}
                  onChange={(e) => setTsh(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Diary notes */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">NOTES / SYMPTOMS</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="How do you feel today? Any custom notes..."
                className="w-full text-xs p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Commit parameters</span>
                </>
              )}
            </button>
          </motion.form>
        )}
      </div>

      {/* Health Ledger Feed Timeline */}
      <div className="space-y-3" id="ledger-section">
        <div className="flex justify-between items-center" id="ledger-head">
          <span className="text-xs font-bold text-slate-700 tracking-wider">HISTORICAL HEALTH TIMELINE</span>
          <span className="text-[10px] font-bold text-slate-400 font-mono">{records.length} RECORDS</span>
        </div>

        {records.length === 0 ? (
          <div className="text-center p-8 bg-slate-50 border border-dashed border-slate-200 rounded-3xl" id="ledger-empty">
            <Clock className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-slate-700">No logs on record</p>
            <p className="text-[10px] text-slate-400 max-w-[200px] mx-auto mt-0.5 leading-normal">
              Get started by uploading a diagnostic file above or using the manual vital logger.
            </p>
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto max-h-[350px] pr-1" id="ledger-list">
            <AnimatePresence>
              {records.map((rec) => {
                const isExpanded = expandedRecordId === rec.id;
                const hasVitals = rec.bloodPressureSystolic || rec.bloodSugar || rec.heartRate || rec.cholesterol || rec.weight || rec.t3 || rec.tsh;

                return (
                  <motion.div
                    key={rec.id}
                    layout="position"
                    onClick={() => {
                      if (rec.source === "extracted" || rec.notes) {
                        setExpandedRecordId(isExpanded ? null : rec.id);
                      }
                    }}
                    className={`p-3 bg-white border border-slate-200 rounded-2xl transition-all shadow-xs ${
                      rec.source === "extracted" || rec.notes ? "cursor-pointer hover:border-slate-350" : ""
                    }`}
                    id={`record-card-${rec.id}`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex gap-2.5 items-center">
                        {/* Feed icon */}
                        <div className={`p-2 rounded-xl text-white ${rec.source === "extracted" ? "bg-blue-600" : "bg-slate-700"}`}>
                          {rec.source === "extracted" ? <Sparkles className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800">
                              {new Date(rec.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                            </span>
                            {rec.source === "extracted" && (
                              <span className="px-1.5 py-0.5 bg-blue-50 text-[8px] font-bold text-blue-600 rounded border border-blue-100 uppercase tracking-wider origin-left scale-90">GEMINI AI</span>
                            )}
                          </div>
                                               {/* List of sub-vitals */}
                          <div className="flex flex-wrap gap-x-2 gap-y-1 mt-1 text-[10px] text-slate-500 font-semibold font-mono">
                            {rec.bloodPressureSystolic && (
                              <span className={
                                (rec.bloodPressureSystolic >= 130 || rec.bloodPressureSystolic < 90 || (rec.bloodPressureDiastolic && (rec.bloodPressureDiastolic >= 80 || rec.bloodPressureDiastolic < 60)))
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                BP: {rec.bloodPressureSystolic}/{rec.bloodPressureDiastolic}
                              </span>
                            )}
                            {rec.bloodSugar && (
                              <span className={
                                (rec.bloodSugar >= 126 || rec.bloodSugar < 70)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                Glucose: {rec.bloodSugar} {rec.sugarType ? `(${rec.sugarType})` : ""}
                              </span>
                            )}
                            {rec.heartRate && (
                              <span className={
                                (rec.heartRate > 100 || rec.heartRate < 60)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                Pulse: {rec.heartRate} bpm
                              </span>
                            )}
                            {rec.cholesterol && (
                              <span className={
                                (rec.cholesterol > 200)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                Cholesterol: {rec.cholesterol}
                              </span>
                            )}
                            {rec.weight && (
                              <span className="bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600">Wt: {rec.weight}kg</span>
                            )}
                            {rec.bmi && (
                              <span className={
                                (rec.bmi >= 25 || rec.bmi < 18.5)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                BMI: {rec.bmi}
                              </span>
                            )}
                            {rec.t3 && (
                              <span className={
                                (rec.t3 > 200 || rec.t3 < 80)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                T3: {rec.t3} ng/dL
                              </span>
                            )}
                            {rec.tsh && (
                              <span className={
                                (rec.tsh > 4.5 || rec.tsh < 0.4)
                                  ? "text-rose-700 font-bold bg-rose-50/90 border border-rose-150 px-1 py-0.5 rounded shadow-3xs"
                                  : "bg-slate-50 border border-slate-150 px-1 py-0.5 rounded text-slate-600"
                              }>
                                TSH: {rec.tsh} mIU/L
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Delete record */}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteRecordClick(rec.id, e)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer transition-colors"
                          id={`delete-btn-${rec.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        
                        {(rec.source === "extracted" || rec.notes) && (
                          <div className="text-slate-400">
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Collapsible Clinical overview */}
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3 pt-3 border-t border-slate-200 flex flex-col gap-2.5 text-xs text-slate-600 leading-relaxed bg-slate-50/50 p-2.5 rounded-xl border border-slate-100"
                        id={`record-detail-expanded-${rec.id}`}
                      >
                        {rec.sourceFileName && (
                          <p className="text-[9px] font-bold text-slate-400 font-mono uppercase">SOURCE ATTACHMENT: {rec.sourceFileName}</p>
                        )}
                        
                        {rec.extractionInsights && (
                          <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                            <span className="font-bold text-blue-700 text-[10px] tracking-wider uppercase block flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                              <span>Clinical AI Review</span>
                            </span>
                            <p className="italic text-slate-700 leading-normal font-sans text-xs">
                              "{rec.extractionInsights}"
                            </p>
                          </div>
                        )}

                        {rec.notes && (
                          <div className="space-y-0.5">
                            <span className="font-bold text-slate-700 text-[10px] tracking-wide uppercase block">Patient Notes</span>
                            <p className="text-slate-600 font-medium">"{rec.notes}"</p>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Custom elegant confirmation modal */}
      <AnimatePresence>
        {recordToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRecordToDelete(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />
            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.15 }}
              className="relative bg-white border border-slate-150 rounded-2.5xl p-6 max-w-xs w-full shadow-2xl space-y-4 text-center z-10"
              id="delete-confirm-modal"
            >
              <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto shadow-xs">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-800 tracking-tight uppercase">Delete Ledger Entry</h3>
                <p className="text-[11px] text-slate-500 leading-normal">
                  Are you sure you want to remove this health entry from your PulseKeep ledger? This action cannot be undone.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRecordToDelete(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-150 text-slate-700 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-xl cursor-pointer transition-colors shadow-xs"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
