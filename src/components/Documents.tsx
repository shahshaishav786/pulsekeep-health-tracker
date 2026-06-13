import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Upload, FileText, Trash2, ShieldCheck, Download, AlertCircle, RefreshCw, FileImage, ShieldAlert } from "lucide-react";

interface DocumentsProps {
  token: string;
}

interface DocumentFile {
  id: string;
  userId: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export default function Documents({ token }: DocumentsProps) {
  const [documents, setDocuments] = useState<DocumentFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [docToDelete, setDocToDelete] = useState<DocumentFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch registered files associated with profile
  const fetchDocuments = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/documents", {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch files.");
      }
      setDocuments(data.documents || []);
    } catch (err: any) {
      setError(err.message || "Failed to load files ledger.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [token]);

  // Usability check: Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processAndUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelectionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processAndUpload(e.target.files[0]);
    }
  };

  // Convert to base64, validate, and POST
  const processAndUpload = (file: File) => {
    setError("");
    setSuccess("");

    // 1. Determine mimeType with safe binary fallback
    const fileMime = file.type || "application/octet-stream";

    // 2. File size validation (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setError("File is too large. The secure clinical vault allows files up to 10MB.");
      return;
    }

    setUploading(true);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = (reader.result as string).split(",")[1];
        
        const response = await fetch("/api/documents/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: fileMime,
            fileData: base64
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Upload failed.");
        }

        setSuccess(`"${data.document.fileName}" secured successfully!`);
        fetchDocuments();
        
        // Auto reset success message
        setTimeout(() => setSuccess(""), 4000);
      } catch (err: any) {
        setError(err.message || "Failed to upload file safely.");
      } finally {
        setUploading(false);
        // Reset file input value
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    };

    reader.onerror = () => {
      setError("Failed to read selected file.");
      setUploading(false);
    };

    reader.readAsDataURL(file);
  };

  // Secure download helper: Opens/downloads privately via auth gateway
  const handleDownload = async (doc: DocumentFile) => {
    try {
      const response = await fetch(`/api/documents/download/${doc.id}`, {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (!response.ok) {
        throw new Error("Unable to retrieve file or session expired.");
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", doc.fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "Failed to download record.");
    }
  };

  const handleDeleteClick = (doc: DocumentFile) => {
    setDocToDelete(doc);
  };

  const handleConfirmDeleteDoc = async () => {
    if (!docToDelete) return;

    try {
      const response = await fetch(`/api/documents/${docToDelete.id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to delete.");
      }
      
      setSuccess("Document eradicated successfully!");
      fetchDocuments();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to delete document.");
    } finally {
      setDocToDelete(null);
    }
  };

  const getFormatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6" id="documents-module-base">
      {/* Header Info */}
      <div id="documents-header">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-600" />
          <span>My Secure Vault</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Store, manage, and retrieve clinical PDFs, images, or prescriptions completely encrypted. Files are privately stored behind session gateways.
        </p>
      </div>

      {/* Main Drag Box Drop zone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2.5xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[140px] ${
          dragActive 
            ? "border-blue-500 bg-blue-50/50" 
            : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/30"
        }`}
        id="secure-drop-zone"
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelectionChange}
          accept="image/*,application/pdf,text/*,.csv,.doc,.docx,.xls,.xlsx,.json"
          className="hidden"
        />
        {uploading ? (
          <div className="space-y-2">
            <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-700">Encrypting & saving to vault...</p>
          </div>
        ) : (
          <div className="space-y-1">
            <Upload className="w-5 h-5 text-slate-400 mx-auto mb-1 animate-bounce" />
            <p className="text-xs font-bold text-slate-800">Drag & Drop or Click to Upload</p>
            <p className="text-[10px] text-slate-400">Supports PDF, Images, Text, Spreadsheets, and other formats up to 10MB</p>
          </div>
        )}
      </div>

      {/* Feedback alerts */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-150 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium" id="vault-error">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium" id="vault-success">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Uploaded Documents List */}
      <div className="space-y-3" id="vault-files-list">
        <div className="flex justify-between items-center px-1">
          <span className="text-[10px] font-bold text-slate-400 tracking-wider">SECURED HEALTH ATTACHMENTS</span>
          <button 
            onClick={fetchDocuments}
            className="text-[9px] font-bold text-blue-600 hover:underline cursor-pointer"
          >
            Refresh List
          </button>
        </div>

        {loading && documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 bg-slate-50 border border-slate-200 rounded-2.5xl">
            <RefreshCw className="w-6 h-6 text-blue-500 animate-spin mb-1" />
            <p className="text-[10px] text-slate-500 font-bold">Scanning secure storage...</p>
          </div>
        ) : documents.length === 0 ? (
          <div className="bg-slate-50 rounded-2.5xl p-8 border border-slate-200 text-center flex flex-col items-center" id="vault-empty">
            <ShieldAlert className="w-8 h-8 text-slate-350 mb-1.5" />
            <p className="text-xs font-bold text-slate-700">Storage Empty</p>
            <p className="text-[10px] text-slate-400 mt-1 max-w-[200px] leading-relaxed">
              No files archived. Upload lab result PDFs, hospital invoices, or diagnostic screenshots securely.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1" id="scr-v-files">
            <AnimatePresence>
              {documents.map((doc) => {
                const isPdf = doc.mimeType === "application/pdf";
                const dateString = new Date(doc.uploadedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric"
                });

                return (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -15 }}
                    className="flex justify-between items-center p-3 bg-white border border-slate-200 rounded-2xl shadow-xs"
                    id={`doc-card-${doc.id}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className={`p-2 rounded-xl shrink-0 ${isPdf ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600"}`}>
                        {isPdf ? <FileText className="w-5 h-5" /> : <FileImage className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-slate-800 truncate" title={doc.fileName}>
                          {doc.fileName}
                        </span>
                        <div className="flex items-center gap-1.5 text-[8.5px] text-slate-400 font-mono mt-0.5">
                          <span>{getFormatSize(doc.size)}</span>
                          <span>•</span>
                          <span>{dateString}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        className="p-1.5 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
                        title="Download Privately"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(doc)}
                        className="p-1.5 hover:bg-red-50 border border-slate-200 hover:border-red-100 rounded-lg text-slate-500 hover:text-red-600 transition-all cursor-pointer"
                        title="Delete File"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Safety Notice Panel */}
      <div className="bg-slate-50 border border-slate-200 p-4 rounded-2.5xl flex items-start gap-2.5 shadow-2xs" id="security-disclaimer">
        <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
        <div className="text-xs space-y-0.5">
          <span className="font-bold text-slate-800 block">ENCRYPTED STORAGE INFORMATION</span>
          <p className="text-slate-500 leading-snug text-[10px]">
            In compliance with HIPAA standard baselines, files are isolated onto a container partition and cannot be indexed by engines or loaded without direct JWT peer-tokens.
          </p>
        </div>
      </div>

      {/* Custom elegant document deletion confirmation modal */}
      <AnimatePresence>
        {docToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDocToDelete(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />
            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.15 }}
              className="relative bg-white border border-slate-150 rounded-2.5xl p-6 max-w-xs w-full shadow-2xl space-y-4 text-center z-10"
              id="doc-delete-confirm-modal"
            >
              <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto shadow-xs">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-800 tracking-tight uppercase">Delete Document</h3>
                <p className="text-[11px] text-slate-500 leading-normal">
                  Are you sure you want to permanently delete <span className="font-semibold text-slate-700">"{docToDelete.fileName}"</span> from the vault? This cannot be undone.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDocToDelete(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-150 text-slate-700 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDoc}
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
