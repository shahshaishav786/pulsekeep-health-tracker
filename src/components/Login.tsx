import React, { useState } from "react";
import { motion } from "motion/react";
import { Shield, Key, UserPlus, HeartPulse, User, LogIn, Sparkles } from "lucide-react";

interface LoginProps {
  onLoginSuccess: (user: { id: string; name: string }) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      setError("User ID is required.");
      return;
    }
    if (!pin) {
      setError("PIN is required.");
      return;
    }
    if (isRegister && !name) {
      setError("Your name is required.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister 
        ? { id: userId, name, pin }
        : { id: userId, pin };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "An error occurred.");
      }

      if (isRegister) {
        setSuccess("Registration successful! Switching to login...");
        setIsRegister(false);
        setPin("");
        setName("");
      } else {
        localStorage.setItem("pulsekeep_user", JSON.stringify(data.user));
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setError(err.message || "Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-between min-h-[580px] p-6 max-w-sm mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm" id="login-card">
      <div className="flex flex-col items-center text-center mt-4">
        {/* Animated App Icon */}
        <motion.div 
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
          className="p-4 bg-blue-50 rounded-full text-blue-600 mb-3 border border-blue-100"
          id="logo-icon-container"
        >
          <HeartPulse className="w-10 h-10" id="pulse-icon" />
        </motion.div>
        
        <h1 className="text-2xl font-bold tracking-tight text-slate-900" id="app-title">PulseKeep</h1>
        <p className="text-[10px] text-slate-400 font-mono font-bold tracking-widest mt-1" id="app-subtitle">SECURE MOBILE HEALTH DATA</p>
        
        <p className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed" id="app-description">
          {isRegister 
            ? "Create a dedicated secure profile to log files and parameters." 
            : "Enter your unique User ID and PIN to access your electronic health portal."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 mt-6" id="login-form">
        {error && (
          <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-100 font-medium" id="login-error-box">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 bg-emerald-50 text-emerald-700 text-xs rounded-xl border border-emerald-100 font-medium" id="login-success-box">
            {success}
          </div>
        )}

        <div className="space-y-3" id="login-fields">
          {/* User ID Field */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1" id="userid-label">YOUR USER ID</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <User className="w-4 h-4" />
              </span>
              <input
                id="userId"
                type="text"
                autoComplete="username"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g., alex_jones"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 text-slate-800 text-sm font-medium rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Name Field (Register Only) */}
          {isRegister && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              id="name-field-container"
            >
              <label className="block text-[10px] font-bold text-slate-500 mb-1" id="fullname-label">FULL NAME</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <UserPlus className="w-4 h-4" />
                </span>
                <input
                  id="fullname"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Alex Jones"
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 text-slate-800 text-sm font-medium rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all placeholder:text-slate-400"
                />
              </div>
            </motion.div>
          )}

          {/* PIN Field */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1" id="pin-label">SECURITY PIN</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Key className="w-4 h-4" />
              </span>
              <input
                id="pin"
                type="password"
                autoComplete="current-password"
                pattern="[a-zA-Z0-9]*"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 text-slate-800 text-sm font-semibold tracking-widest rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>

        <button
          id="login-submit-btn"
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm hover:shadow active:scale-[0.98]"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : isRegister ? (
            <>
              <UserPlus className="w-4 h-4" />
              <span>Create Health Profile</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              <span>Access Records</span>
            </>
          )}
        </button>
      </form>

      <div className="text-center mt-6 p-3 bg-slate-50 rounded-2xl border border-slate-200" id="login-toggle-panel">
        <p className="text-xs text-slate-500 font-medium" id="toggle-prompt">
          {isRegister ? "Already tracking?" : "New user ID?"}
        </p>
        <button
          id="toggle-view-btn"
          type="button"
          onClick={() => {
            setIsRegister(!isRegister);
            setError("");
            setSuccess("");
          }}
          className="text-xs text-blue-600 hover:text-blue-700 font-bold mt-1 inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          {isRegister ? "Log In with ID" : "Register a New User ID"}
        </button>
      </div>
    </div>
  );
}
