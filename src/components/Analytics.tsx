import React, { useState } from "react";
import { motion } from "motion/react";
import { HeartPulse, Droplets, Activity, Weight, Info, Calendar, PlusCircle } from "lucide-react";
import { HealthRecord } from "../types";

interface AnalyticsProps {
  records: HealthRecord[];
}

type ParameterType = "bp" | "sugar" | "heart" | "cholesterol" | "weight" | "t3" | "tsh";

export default function Analytics({ records }: AnalyticsProps) {
  const [activeParam, setActiveParam] = useState<ParameterType>("bp");
  const [hoveredNode, setHoveredNode] = useState<{ x: number, y: number, value: any, date: string, details?: string, isAbnormal?: boolean } | null>(null);
  
  // Date range state configurations
  const [rangePreset, setRangePreset] = useState<"all" | "7d" | "30d" | "90d" | "yearly" | "custom">("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const isRecordPointAbnormal = (rec: HealthRecord) => {
    if (activeParam === "bp") {
      const sys = rec.bloodPressureSystolic;
      const dia = rec.bloodPressureDiastolic;
      const sysAb = sys !== undefined && (sys < 90 || sys > 120);
      const diaAb = dia !== undefined && (dia < 60 || dia > 80);
      return sysAb || diaAb;
    }
    if (activeParam === "sugar") {
      const g = rec.bloodSugar;
      if (g === undefined) return false;
      if (rec.sugarType === 'fasting') return g < 70 || g > 100;
      return g < 70 || g > 140;
    }
    if (activeParam === "heart") {
      return rec.heartRate !== undefined && (rec.heartRate < 60 || rec.heartRate > 100);
    }
    if (activeParam === "cholesterol") {
      return rec.cholesterol !== undefined && rec.cholesterol > 200;
    }
    if (activeParam === "weight") {
      return rec.bmi !== undefined && (rec.bmi < 18.5 || rec.bmi >= 25);
    }
    if (activeParam === "t3") {
      return rec.t3 !== undefined && (rec.t3 < 80 || rec.t3 > 200);
    }
    if (activeParam === "tsh") {
      return rec.tsh !== undefined && (rec.tsh < 0.4 || rec.tsh > 4.5);
    }
    return false;
  };

  // Get records filtered by parameter AND date range selection
  const validRecords = (() => {
    let result = [...records].filter(r => {
      if (activeParam === "bp") return r.bloodPressureSystolic !== undefined || r.bloodPressureDiastolic !== undefined;
      if (activeParam === "sugar") return r.bloodSugar !== undefined;
      if (activeParam === "heart") return r.heartRate !== undefined;
      if (activeParam === "cholesterol") return r.cholesterol !== undefined;
      if (activeParam === "weight") return r.weight !== undefined;
      if (activeParam === "t3") return r.t3 !== undefined;
      if (activeParam === "tsh") return r.tsh !== undefined;
      return false;
    });

    const now = new Date();
    // Normalize current date's midnight for precise boundaries
    now.setHours(23, 59, 59, 999);

    if (rangePreset === "7d") {
      const cutOff = new Date();
      cutOff.setDate(now.getDate() - 7);
      cutOff.setHours(0, 0, 0, 0);
      result = result.filter(r => new Date(r.date) >= cutOff);
    } else if (rangePreset === "30d") {
      const cutOff = new Date();
      cutOff.setDate(now.getDate() - 30);
      cutOff.setHours(0, 0, 0, 0);
      result = result.filter(r => new Date(r.date) >= cutOff);
    } else if (rangePreset === "90d") {
      const cutOff = new Date();
      cutOff.setDate(now.getDate() - 90);
      cutOff.setHours(0, 0, 0, 0);
      result = result.filter(r => new Date(r.date) >= cutOff);
    } else if (rangePreset === "yearly") {
      const cutOff = new Date();
      cutOff.setFullYear(now.getFullYear() - 1);
      cutOff.setHours(0, 0, 0, 0);
      result = result.filter(r => new Date(r.date) >= cutOff);
    } else if (rangePreset === "custom") {
      if (startDate) {
        result = result.filter(r => r.date >= startDate);
      }
      if (endDate) {
        result = result.filter(r => r.date <= endDate);
      }
    }

    return result.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  })();

  // Visual Bounds & Parameters configuration
  const padding = 45;
  const graphWidth = 320;
  const graphHeight = 160;

  // Render SVG Graph Helper
  const getGraphContent = () => {
    if (validRecords.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center text-center p-10 bg-slate-50 border border-slate-200 rounded-3xl" id="analytics-empty">
          <Calendar className="w-10 h-10 text-slate-300 mb-2" />
          <p className="text-sm font-bold text-slate-800">Timeline Empty</p>
          <p className="text-xs text-slate-505 max-w-xs mt-1">
            Log manual parameters or upload a medical test report to visualize health metric lines.
          </p>
        </div>
      );
    }

    // Determine Y Bounds based on active parameter
    let yMax = 100;
    let yMin = 0;
    let healthyRange: { min: number; max: number; label: string } | null = null;

    if (activeParam === "bp") {
      yMax = 200;
      yMin = 40;
      healthyRange = { min: 80, max: 120, label: "Normal Systolic (80-120)" };
    } else if (activeParam === "sugar") {
      yMax = 250;
      yMin = 50;
      healthyRange = { min: 70, max: 100, label: "Normal Fasting (70-100)" };
    } else if (activeParam === "heart") {
      yMax = 150;
      yMin = 40;
      healthyRange = { min: 60, max: 100, label: "Normal Resting (60-100)" };
    } else if (activeParam === "cholesterol") {
      yMax = 300;
      yMin = 100;
      healthyRange = { min: 120, max: 200, label: "Optimal (< 200)" };
    } else if (activeParam === "weight") {
      const weights = validRecords.map(r => r.weight || 0);
      yMax = Math.max(...weights) + 10;
      yMin = Math.max(0, Math.min(...weights) - 10);
    } else if (activeParam === "t3") {
      yMax = 250;
      yMin = 40;
      healthyRange = { min: 80, max: 200, label: "Normal T3 (80-20 ng/dL)" };
    } else if (activeParam === "tsh") {
      yMax = 10;
      yMin = 0;
      healthyRange = { min: 0.4, max: 4.5, label: "Normal TSH (0.4-4.5 mIU/L)" };
    }

    // Mapping Coordinates function
    const getX = (index: number) => {
      if (validRecords.length <= 1) return padding + graphWidth / 2;
      return padding + (index / (validRecords.length - 1)) * (graphWidth - padding * 2);
    };

    const getY = (val: number) => {
      const scale = (graphHeight - padding * 2) / (yMax - yMin);
      const unclamped = graphHeight - padding - (val - yMin) * scale;
      return Math.min(Math.max(unclamped, padding), graphHeight - padding);
    };

    // Draw lines
    let linePath1 = ""; // Primary metric (e.g. Systolic or sugar etc)
    let linePath2 = ""; // Secondary metric (e.g. Diastolic)
    let areaPath1 = ""; // Area path underneath primary metric
    
    validRecords.forEach((rec, idx) => {
      const x = getX(idx);
      
      if (activeParam === "bp") {
        if (rec.bloodPressureSystolic) {
          const y1 = getY(rec.bloodPressureSystolic);
          linePath1 += `${idx === 0 ? "M" : "L"} ${x} ${y1} `;
        }
        if (rec.bloodPressureDiastolic) {
          const y2 = getY(rec.bloodPressureDiastolic);
          linePath2 += `${idx === 0 ? "M" : "L"} ${x} ${y2} `;
        }
      } else {
        const val = 
          activeParam === "sugar" ? rec.bloodSugar :
          activeParam === "heart" ? rec.heartRate :
          activeParam === "cholesterol" ? rec.cholesterol :
          activeParam === "weight" ? rec.weight :
          activeParam === "t3" ? rec.t3 :
          activeParam === "tsh" ? rec.tsh : undefined;
        if (val) {
          const y = getY(val);
          linePath1 += `${idx === 0 ? "M" : "L"} ${x} ${y} `;
        }
      }
    });

    // Close area paths for stunning gradient fill
    if (linePath1 && validRecords.length > 1) {
      const firstX = getX(0);
      const lastX = getX(validRecords.length - 1);
      const baseY = graphHeight - padding;
      areaPath1 = `${linePath1} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
    }

    // Grid details
    const horizontalGridLines = [yMin + (yMax - yMin) * 0.25, yMin + (yMax - yMin) * 0.5, yMin + (yMax - yMin) * 0.75];
    const abnormalCount = validRecords.filter(isRecordPointAbnormal).length;

    return (
      <div className="space-y-4" id="graph-stage-wrapper">
        {abnormalCount > 0 && (
          <div className="p-3 bg-rose-50 border border-rose-150 rounded-2.5xl flex items-start gap-2.5 shadow-2xs animate-pulse" id="analytics-alert-banner">
            <span className="p-1 h-5 w-5 bg-rose-600 rounded-full text-white text-[10px] flex items-center justify-center font-extrabold font-sans shrink-0">!</span>
            <div>
              <p className="text-[11px] font-extrabold text-rose-800 uppercase tracking-tight">VITAL LIMIT WARNING</p>
              <p className="text-[10px] text-rose-600 font-medium leading-tight mt-0.5">
                {abnormalCount} of your health ledger entries in this {rangePreset === "all" ? "timeline" : rangePreset} range go beyond normal limits. Out-of-bounds nodes are colored red below.
              </p>
            </div>
          </div>
        )}

        {/* SVG Container Card */}
        <div className="bg-white p-4 border border-slate-200 rounded-3xl relative shadow-xs" id="svg-graph-card">
          
          <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} className="w-full h-auto overflow-visible" id="svg-canvas">
            <defs>
              <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.00" />
              </linearGradient>
            </defs>

            {/* Render Healthy Range Zone */}
            {healthyRange && (
              <rect
                x={padding}
                y={getY(healthyRange.max)}
                width={graphWidth - padding * 2}
                height={Math.abs(getY(healthyRange.min) - getY(healthyRange.max))}
                fill="#eff6ff"
                rx={4}
                className="opacity-80"
              />
            )}

            {/* Horizontal Grid lines */}
            {horizontalGridLines.map((lineVal, idx) => (
              <g key={idx} className="opacity-40">
                <line
                  style={{ strokeDasharray: "3,3" }}
                  x1={padding}
                  y1={getY(lineVal)}
                  x2={graphWidth - padding}
                  y2={getY(lineVal)}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={padding - 8}
                  y={getY(lineVal) + 3}
                  textAnchor="end"
                  fontSize="8"
                  className="fill-slate-400 font-mono"
                >
                  {Math.round(lineVal)}
                </text>
              </g>
            ))}

            {/* X Axis & Labels */}
            <line
              x1={padding}
              y1={graphHeight - padding}
              x2={graphWidth - padding}
              y2={graphHeight - padding}
              stroke="#e2e8f0"
              strokeWidth={1.5}
            />

            {/* Chart Area Fills */}
            {areaPath1 && (
              <path d={areaPath1} fill="url(#chartGradient)" />
            )}

            {/* Chart Line Paths */}
            {linePath1 && (
              <motion.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1, ease: "easeOut" }}
                d={linePath1}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}

            {linePath2 && (
              <motion.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1, ease: "easeOut" }}
                d={linePath2}
                fill="none"
                stroke="#ef4444"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}

            {/* Data point Nodes */}
            {validRecords.map((rec, idx) => {
              const x = getX(idx);
              const dateObj = new Date(rec.date);
              const formattedDate = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
              const isAb = isRecordPointAbnormal(rec);

              if (activeParam === "bp") {
                const sys = rec.bloodPressureSystolic;
                const dia = rec.bloodPressureDiastolic;
                return (
                  <g key={rec.id}>
                    {/* Systolic Node */}
                    {sys && (
                      <circle
                        cx={x}
                        cy={getY(sys)}
                        r={hoveredNode?.date === rec.date ? 5.5 : 4}
                        fill={isAb ? "#ef4444" : "#2563eb"}
                        stroke="white"
                        strokeWidth={1.5}
                        className="cursor-pointer transition-all hover:scale-125 font-sans"
                        onMouseEnter={(e) => {
                          setHoveredNode({
                            x,
                            y: getY(sys),
                            value: `${sys}/${dia} mmHg`,
                            date: formattedDate,
                            details: `Systolic BP: ${sys} | Diastolic BP: ${dia}${isAb ? " (⚠️ Beyond Limits)" : ""}`,
                            isAbnormal: isAb
                          });
                        }}
                        onMouseLeave={() => setHoveredNode(null)}
                      />
                    )}
                  </g>
                );
              } else {
                const val = 
                  activeParam === "sugar" ? rec.bloodSugar :
                  activeParam === "heart" ? rec.heartRate :
                  activeParam === "cholesterol" ? rec.cholesterol :
                  activeParam === "weight" ? rec.weight :
                  activeParam === "t3" ? rec.t3 :
                  activeParam === "tsh" ? rec.tsh : undefined;
                if (val) {
                  const y = getY(val);
                  const suffix = 
                    activeParam === "sugar" ? " mg/dL" : 
                    activeParam === "heart" ? " BPM" : 
                    activeParam === "cholesterol" ? " mg/dL" : 
                    activeParam === "weight" ? " kg" :
                    activeParam === "t3" ? " ng/dL" : " mIU/L";
                  return (
                    <circle
                      key={rec.id}
                      cx={x}
                      cy={y}
                      r={hoveredNode?.date === rec.date ? 5.5 : 4}
                      fill={isAb ? "#ef4444" : "#2563eb"}
                      stroke="white"
                      strokeWidth={1.5}
                      className="cursor-pointer transition-all hover:scale-125"
                      onMouseEnter={() => {
                        setHoveredNode({
                          x,
                          y,
                          value: `${val}${suffix}`,
                          date: formattedDate,
                          details: activeParam === "sugar" 
                            ? `Glucose lvl: ${val} (${rec.sugarType || "fasting"})${isAb ? " (⚠️ Out of Range)" : ""}` 
                            : isAb ? "⚠️ Guideline threshold warning." : "Metric lies within standard healthy limits.",
                          isAbnormal: isAb
                        });
                      }}
                      onMouseLeave={() => setHoveredNode(null)}
                    />
                  );
                }
              }
              return null;
            })}

            {/* Timeline date strings */}
            {validRecords.map((rec, idx) => {
              // Only draw 1st, middle, and last date strings to keep visual text layout clean
              const shouldDraw = idx === 0 || idx === validRecords.length - 1 || (validRecords.length > 2 && idx === Math.floor(validRecords.length / 2));
              if (!shouldDraw) return null;
              
              const dateObj = new Date(rec.date);
              const formattedDate = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
              const x = getX(idx);

              return (
                <text
                  key={rec.id}
                  x={x}
                  y={graphHeight - padding + 14}
                  textAnchor="middle"
                  fontSize="7.5"
                  className="fill-slate-400 font-bold"
                >
                  {formattedDate}
                </text>
              );
            })}
          </svg>

          {/* Interactive Hover Card Tooltip */}
          {hoveredNode && (
            <div 
              style={{
                position: "absolute",
                left: `${Math.min(Math.max(hoveredNode.x - 65, 10), graphWidth - 140)}px`,
                top: `${Math.max(hoveredNode.y - 55, 10)}px`,
              }}
              className="z-30 p-2 text-slate-100 bg-slate-900 rounded-lg shadow-md text-[10px] pointer-events-none border border-slate-850 flex flex-col gap-0.5"
              id="graph-hover-tooltip"
            >
              <div className="flex justify-between font-mono gap-4">
                <span className="text-slate-400">{hoveredNode.date}</span>
                <span className={`font-bold ${hoveredNode.isAbnormal ? "text-rose-400" : "text-blue-400"}`}>{hoveredNode.value}</span>
              </div>
              {hoveredNode.details && (
                <span className={`text-[8.5px] scale-95 origin-left leading-none font-sans mt-0.5 ${hoveredNode.isAbnormal ? "text-rose-300 font-bold" : "text-slate-300"}`}>{hoveredNode.details}</span>
              )}
            </div>
          )}
        </div>

        {/* Clinical Reference Info Panel */}
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2.5xl flex items-start gap-2.5" id="health-benchmark-panel">
          <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
          <div className="text-xs space-y-1">
            <span className="font-bold text-slate-800 block text-blue-900">GUIDELINE RANGES & BENCHMARKS</span>
            {activeParam === "bp" && (
              <p className="text-slate-600 leading-snug">
                <strong>Blood Pressure:</strong> Normal systolic is under 120 and diastolic is under 80 (e.g. 115/75 mmHg). Elevated is 120-129/&lt;80. Stage 1 hypertension begins at 130/80.
              </p>
            )}
            {activeParam === "sugar" && (
              <p className="text-slate-600 leading-snug">
                <strong>Blood Sugar:</strong> Fasting: 70-99 mg/dL is ideal, 100-125 is pre-diabetic, and 126+ is diabetic. Post-prandial (2 hours post meals): under 140 mg/dL is normal.
              </p>
            )}
            {activeParam === "heart" && (
              <p className="text-slate-600 leading-snug">
                <strong>Resting Heart Rate:</strong> Normal ranges from 60 to 100 BPM. Elite athletes may measure under 55 BPM. Elevates with anxiety, fever, or intense training.
              </p>
            )}
            {activeParam === "cholesterol" && (
              <p className="text-slate-600 leading-snug">
                <strong>Cholesterol:</strong> Desirable total cholesterol is under 200 mg/dL. 200-239 is borderline high. 240+ is considered high risk.
              </p>
            )}
            {activeParam === "weight" && (
              <p className="text-slate-600 leading-snug">
                <strong>BMI & Weight:</strong> Normal weight BMI stands between 18.5 and 24.9. BMI 25 to 29.9 is overweight, and obesity is classified as 30+.
              </p>
            )}
            {activeParam === "t3" && (
              <p className="text-slate-600 leading-snug">
                <strong>Triiodothyronine (T3):</strong> Normal healthy range is between 80 to 200 ng/dL. Elevated levels potentially suggest hyperthyroidism, whereas lower quantities represent potential signs of hypothyroidism.
              </p>
            )}
            {activeParam === "tsh" && (
              <p className="text-slate-600 leading-snug">
                <strong>TSH (Thyroid Stimulating Hormone):</strong> Standard healthy range spans 0.4 to 4.5 mIU/L. High TSH indicates an underactive thyroid (hypothyroidism); low TSH suggests an overactive thyroid (hyperthyroidism).
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6" id="analytics-master">
      {/* Parameter Selection Grid */}
      <div className="grid grid-cols-7 gap-1 p-1 bg-slate-100 rounded-2xl" id="analytics-parameter-navbar">
        {/* BP */}
        <button
          onClick={() => { setActiveParam("bp"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "bp" 
              ? "bg-white text-blue-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-850"
          }`}
          id="tab-bp"
        >
          <Activity className="w-4 h-4" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">B.P.</span>
        </button>

        {/* Sugar */}
        <button
          onClick={() => { setActiveParam("sugar"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "sugar" 
              ? "bg-white text-blue-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-850"
          }`}
          id="tab-sugar"
        >
          <Droplets className="w-4 h-4" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">Glucose</span>
        </button>

        {/* Heart Rate */}
        <button
          onClick={() => { setActiveParam("heart"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "heart" 
              ? "bg-white text-blue-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-850"
          }`}
          id="tab-heart"
        >
          <HeartPulse className="w-4 h-4" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">Pulse</span>
        </button>

        {/* Cholesterol */}
        <button
          onClick={() => { setActiveParam("cholesterol"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "cholesterol" 
              ? "bg-white text-blue-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-850"
          }`}
          id="tab-cholesterol"
        >
          <Activity className="w-4 h-4 rotate-90" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">Lipid</span>
        </button>

        {/* Weight */}
        <button
          onClick={() => { setActiveParam("weight"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "weight" 
              ? "bg-white text-blue-600 shadow-xs font-bold" 
              : "text-slate-505 hover:text-slate-850"
          }`}
          id="tab-weight"
        >
          <Weight className="w-4 h-4" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">Weight</span>
        </button>

        {/* T3 */}
        <button
          onClick={() => { setActiveParam("t3"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "t3" 
              ? "bg-white text-indigo-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-855"
          }`}
          id="tab-t3"
        >
          <Activity className="w-4 h-4 text-indigo-500" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">T3</span>
        </button>

        {/* TSH */}
        <button
          onClick={() => { setActiveParam("tsh"); setHoveredNode(null); }}
          className={`flex flex-col items-center justify-center p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
            activeParam === "tsh" 
              ? "bg-white text-indigo-600 shadow-xs font-bold" 
              : "text-slate-500 hover:text-slate-855"
          }`}
          id="tab-tsh"
        >
          <HeartPulse className="w-4 h-4 text-indigo-500" />
          <span className="text-[10px] mt-1 font-semibold leading-none scale-90">TSH</span>
        </button>
      </div>

      {/* Date Range Filtering Panel */}
      <div className="bg-white p-3.5 border border-slate-200 rounded-2.5xl space-y-3" id="analytics-date-filters">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>DATE BOUNDS</span>
          </span>
          <span className="text-[9px] font-bold text-slate-400 font-mono tracking-wider bg-slate-100 px-1.5 py-0.5 rounded-md">
            {validRecords.length} LOGS IN RANGE
          </span>
        </div>
        
        <div className="grid grid-cols-5 gap-1 p-0.5 bg-slate-100 rounded-xl">
          <button
            key="all"
            type="button"
            onClick={() => { setRangePreset("all"); setHoveredNode(null); }}
            className={`py-1.5 text-[9.5px] font-bold rounded-lg cursor-pointer transition-all ${rangePreset === "all" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"}`}
          >
            All-Time
          </button>
          <button
            key="7d"
            type="button"
            onClick={() => { setRangePreset("7d"); setHoveredNode(null); }}
            className={`py-1.5 text-[9.5px] font-bold rounded-lg cursor-pointer transition-all ${rangePreset === "7d" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"}`}
          >
            7 Days
          </button>
          <button
            key="30d"
            type="button"
            onClick={() => { setRangePreset("30d"); setHoveredNode(null); }}
            className={`py-1.5 text-[9.5px] font-bold rounded-lg cursor-pointer transition-all ${rangePreset === "30d" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"}`}
          >
            30 Days
          </button>
          <button
            key="yearly"
            type="button"
            onClick={() => { setRangePreset("yearly"); setHoveredNode(null); }}
            className={`py-1.5 text-[9.5px] font-bold rounded-lg cursor-pointer transition-all ${rangePreset === "yearly" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"}`}
          >
            Yearly
          </button>
          <button
            key="custom"
            type="button"
            onClick={() => { setRangePreset("custom"); setHoveredNode(null); }}
            className={`py-1.5 text-[9.5px] font-bold rounded-lg cursor-pointer transition-all ${rangePreset === "custom" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"}`}
          >
            Custom
          </button>
        </div>

        {/* Custom Start / End Dates inputs */}
        {rangePreset === "custom" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-150"
            id="custom-date-inputs"
          >
            <div>
              <label className="block text-[8.5px] font-bold text-slate-400 mb-0.5" id="startDate-lbl">START DATE</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setHoveredNode(null); }}
                className="w-full text-xs font-semibold p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[8.5px] font-bold text-slate-400 mb-0.5" id="endDate-lbl">END DATE</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setHoveredNode(null); }}
                className="w-full text-xs font-semibold p-2 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </motion.div>
        )}
      </div>

      {getGraphContent()}
    </div>
  );
}
