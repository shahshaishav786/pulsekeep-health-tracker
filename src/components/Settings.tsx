import React, { useState } from "react";
import { Shield, Key, Eye, EyeOff, AlertCircle, Check, Info, Lock } from "lucide-react";

interface SettingsProps {
  token: string;
  userName: string;
  onLogout: () => void;
}

export default function Settings({ token, userName, onLogout }: SettingsProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPass, setShowPass] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all password fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Your new passwords do not match.");
      return;
    }

    if (newPassword.length < 4) {
      setError("New password must be at least 4 characters long.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to update your password.");
      }

      setSuccess("Your profile password has been securely updated!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "An error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6" id="settings-module-base">
      {/* Header */}
      <div id="settings-header">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600" />
          <span>Security & Accountability</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Manage your patient credentials, review platform privacy standards, and strengthen password profiles as needed.
        </p>
      </div>

      {/* Account Info Profile Panel */}
      <div className="bg-slate-50 border border-slate-200 p-4 rounded-2.5xl space-y-2" id="account-card">
        <p className="text-[10px] font-bold text-slate-400 tracking-wider">ACTIVE PATIENT PROFILE</p>
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-505 font-medium">User Ledger ID:</span>
          <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-150">{token}</span>
        </div>
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-505 font-medium">Full Name:</span>
          <span className="font-bold text-slate-800">{userName}</span>
        </div>
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-505 font-medium">Encryption Status:</span>
          <span className="font-bold text-emerald-600 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            <span>PBKDF2 Secured</span>
          </span>
        </div>
      </div>

      {/* Password management Form */}
      <form onSubmit={handleUpdatePassword} className="bg-white p-4.5 border border-slate-200 rounded-3xl space-y-4" id="change-pass-form">
        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
          <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <Key className="w-4 h-4 text-blue-600" />
            <span>CHANGE SECURITY PASSWORD</span>
          </span>
          <button
            type="button"
            onClick={() => setShowPass(!showPass)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-150 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium" id="ch-pass-error">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium" id="ch-pass-success">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Inputs */}
        <div className="space-y-3">
          {/* Current Password Field */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1" id="curpass-lbl">CURRENT ACCESS PIN/PASSWORD</label>
            <input
              id="currentPassword"
              type={showPass ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 text-slate-850 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>

          {/* New Password Field */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1" id="newpass-lbl">NEW SECURITY PASSWORD (MIN 4 CHARS)</label>
            <input
              id="newPassword"
              type={showPass ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 text-slate-850 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>

          {/* Confirm New Password Field */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1" id="confpass-lbl">CONFIRM NEW PASSWORD</label>
            <input
              id="confirmPassword"
              type={showPass ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 text-slate-850 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Submit */}
        <button
          id="change-pass-submit"
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer hover:shadow active:scale-[0.98]"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span>Update Credentials</span>
            </>
          )}
        </button>
      </form>

      {/* HIPAA / Data Safeguards description */}
      <div className="bg-slate-50 border border-slate-200 p-4 rounded-2.5xl flex items-start gap-2.5" id="hipaa-safeguards-card">
        <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-xs space-y-1">
          <span className="font-bold text-slate-800 block">DATA PRIVACY ASSURANCE</span>
          <p className="text-slate-500 leading-snug text-[10px]">
            PulseKeep processes login details using industrial PBKDF2 salting. The database does not preserve plain-text, ensuring patient records are impenetrable even in the case of diagnostic physical exposure.
          </p>
        </div>
      </div>
    </div>
  );
}
