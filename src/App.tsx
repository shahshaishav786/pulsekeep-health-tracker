import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Home, Activity, Sparkles, LogOut, HeartPulse, User, RefreshCw, FolderClosed, Shield } from "lucide-react";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Analytics from "./components/Analytics";
import MedicalReportUpload from "./components/MedicalReportUpload";
import Documents from "./components/Documents";
import Settings from "./components/Settings";
import { HealthRecord } from "./types";

export default function App() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"dashboard" | "analytics" | "upload" | "documents" | "settings">("dashboard");

  // Load existing session on mount
  useEffect(() => {
    const savedUser = localStorage.getItem("pulsekeep_user");
    if (savedUser) {
      try {
        const u = JSON.parse(savedUser);
        setUser(u);
      } catch (e) {
        localStorage.removeItem("pulsekeep_user");
      }
    }
  }, []);

  // Fetch health records when logged in
  const fetchRecords = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const response = await fetch("/api/health-records", {
        headers: {
          "Authorization": `Bearer ${user.id}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        setRecords(data.records || []);
      }
    } catch (err) {
      console.error("Error fetching patient records:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchRecords();
    } else {
      setRecords([]);
    }
  }, [user]);

  const handleLogRawOut = () => {
    localStorage.removeItem("pulsekeep_user");
    setUser(null);
    setActiveTab("dashboard");
  };

  const renderActiveView = () => {
    if (loading && records.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-12 text-center h-[350px]">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-2" />
          <p className="text-xs text-slate-500 font-bold">Synchronizing medical data...</p>
        </div>
      );
    }

    switch (activeTab) {
      case "dashboard":
        return (
          <Dashboard
            token={user?.id || ""}
            records={records}
            onRecordSaved={fetchRecords}
          />
        );
      case "analytics":
        return <Analytics records={records} />;
      case "upload":
        return (
          <MedicalReportUpload
            token={user?.id || ""}
            onRecordSaved={() => {
              fetchRecords();
              setActiveTab("dashboard");
            }}
          />
        );
      case "documents":
        return <Documents token={user?.id || ""} />;
      case "settings":
        return (
          <Settings
            token={user?.id || ""}
            userName={user?.name || ""}
            onLogout={handleLogRawOut}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 antialiased text-slate-900 font-sans" id="pulsekeep-viewport-base">
      <div className="w-full max-w-sm relative" id="mobile-mockup-frame">
        
        {/* Sleek Smartphone Mockup shell */}
        <div className="relative bg-slate-900 p-3.5 rounded-[50px] shadow-2xl border-4 border-slate-800 overflow-hidden ring-12 ring-slate-950/5 min-h-[750px] flex flex-col justify-between">
          
          {/* Dynamic Top Island Bar Notch */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-[18px] bg-slate-950 rounded-b-2xl z-50 flex items-center justify-center gap-1.5" id="dynamic-notch">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-900/80 border border-slate-850" />
            <div className="w-10 h-1 rounded-full bg-slate-900" />
          </div>

          {/* Electronic Inner Display Panel */}
          <div className="flex-1 bg-slate-50 rounded-[38px] overflow-hidden flex flex-col pt-5 justify-between relative" id="inner-lcd-screen">
            
            {/* Header section (Visible only when authenticated) */}
            {user && (
              <header className="px-5 py-4 bg-white border-b border-slate-200 flex items-center justify-between z-10 shadow-sm" id="client-screen-header">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg border border-blue-100">
                    <HeartPulse className="w-4 h-4 animate-pulse text-blue-600" />
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-bold text-slate-400 tracking-wider font-mono">PULSEKEEP PORTAL</span>
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{user.name}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={fetchRecords}
                    className="p-1.5 hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 cursor-pointer transition-all"
                    id="sync-btn"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleLogRawOut}
                    className="p-1.5 hover:bg-rose-50 border border-slate-200 hover:border-rose-100 rounded-lg text-slate-500 hover:text-rose-600 cursor-pointer transition-all"
                    id="logout-btn"
                    title="Log Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>
            )}

            {/* View Canvas Body */}
            <main className="flex-1 overflow-y-auto px-5 py-4" id="view-layer">
              {user ? (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.18 }}
                  >
                    {renderActiveView()}
                  </motion.div>
                </AnimatePresence>
              ) : (
                <Login onLoginSuccess={(u) => setUser(u)} />
              )}
            </main>

            {/* Bottom Smartphone Navigation Menu (Visible only when authenticated) */}
            {user && (
              <nav className="bg-white border-t border-slate-200 px-2 py-2 flex justify-between items-center z-10 shadow-[0_-2px_10px_rgba(0,0,0,0.02)]" id="bottom-navbar">
                
                {/* Dashboard / Ledger Feed Option */}
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className={`flex-1 flex flex-col items-center justify-center p-1 cursor-pointer transition-colors ${
                    activeTab === "dashboard" ? "text-blue-600 font-bold" : "text-slate-400 hover:text-slate-650"
                  }`}
                  id="nav-to-vitals"
                >
                  <Home className="w-4.5 h-4.5" />
                  <span className="text-[8px] mt-1 font-semibold leading-none scale-90">Home</span>
                </button>

                {/* Report AI Option */}
                <button
                  onClick={() => setActiveTab("upload")}
                  className={`flex-1 flex flex-col items-center justify-center p-1 cursor-pointer transition-colors ${
                    activeTab === "upload" ? "text-blue-600 font-bold" : "text-slate-400 hover:text-slate-650"
                  }`}
                  id="nav-to-upload"
                >
                  <div className="relative">
                    <Sparkles className="w-4.5 h-4.5" />
                    <span className="absolute -top-1 -right-2 flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-500"></span>
                    </span>
                  </div>
                  <span className="text-[8px] mt-1 font-semibold leading-none scale-90">Auto-Extract</span>
                </button>

                {/* Timeline Analytics Option */}
                <button
                  onClick={() => setActiveTab("analytics")}
                  className={`flex-1 flex flex-col items-center justify-center p-1 cursor-pointer transition-colors ${
                    activeTab === "analytics" ? "text-blue-600 font-bold" : "text-slate-400 hover:text-slate-650"
                  }`}
                  id="nav-to-analytics"
                >
                  <Activity className="w-4.5 h-4.5" />
                  <span className="text-[8px] mt-1 font-semibold leading-none scale-90">Analytics</span>
                </button>

                {/* Secure Documents Drawer Option */}
                <button
                  onClick={() => setActiveTab("documents")}
                  className={`flex-1 flex flex-col items-center justify-center p-1 cursor-pointer transition-colors ${
                    activeTab === "documents" ? "text-blue-600 font-bold" : "text-slate-400 hover:text-slate-650"
                  }`}
                  id="nav-to-docs"
                >
                  <FolderClosed className="w-4.5 h-4.5" />
                  <span className="text-[8px] mt-1 font-semibold leading-none scale-90">Vault</span>
                </button>

                {/* Security Settings Option */}
                <button
                  onClick={() => setActiveTab("settings")}
                  className={`flex-1 flex flex-col items-center justify-center p-1 cursor-pointer transition-colors ${
                    activeTab === "settings" ? "text-blue-600 font-bold" : "text-slate-400 hover:text-slate-650"
                  }`}
                  id="nav-to-settings"
                >
                  <Shield className="w-4.5 h-4.5" />
                  <span className="text-[8px] mt-1 font-semibold leading-none scale-90">Security</span>
                </button>

              </nav>
            )}

            {/* Bottom Screen Bar */}
            <div className="w-full bg-white flex justify-center pb-2 pt-1" id="iphone-home-bar-area">
              <div className="w-24 h-1 bg-slate-200 rounded-full" />
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
