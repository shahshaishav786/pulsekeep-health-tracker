import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import crypto from "crypto";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfModule = require("pdf-parse");
const pdf = typeof pdfModule === "function" ? pdfModule : (pdfModule && typeof pdfModule.default === "function" ? pdfModule.default : null);

dotenv.config();

const app = express();
const PORT = 3000;

// Set up JSON Database
const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "db.json");
const UPLOADS_DIR = path.join(DB_DIR, "uploads");

interface DbSchema {
  users: Record<string, { id: string; name: string; pin?: string; passwordHash: string; salt: string; createdAt: string }>;
  records: Record<string, any[]>;
  documents: Record<string, { id: string; userId: string; fileName: string; mimeType: string; size: number; securePath: string; uploadedAt: string }[]>;
}

// Cryptographic hash helpers
function hashPassword(password: string, customSalt?: string): { salt: string; hash: string } {
  const salt = customSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, hash: string): boolean {
  const testHash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return testHash === hash;
}

function initDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ users: {}, records: {}, documents: {} }, null, 2));
  }
}

function readDb(): DbSchema {
  initDb();
  try {
    const content = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(content);
    // Ensure all keys are initialized
    if (!parsed.users) parsed.users = {};
    if (!parsed.records) parsed.records = {};
    if (!parsed.documents) parsed.documents = {};
    return parsed;
  } catch (e) {
    return { users: {}, records: {}, documents: {} };
  }
}

function writeDb(data: DbSchema) {
  initDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// Global middleware
app.use(express.json({ limit: "25mb" }));

// Express route for health API
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Middleware to extract user ID from custom Authorization header: "Bearer USER_ID"
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing authorization token." });
  }
  const userId = authHeader.substring(7).trim().toLowerCase();
  
  const db = readDb();
  const user = db.users[userId];
  if (!user) {
    return res.status(401).json({ error: "Invalid user session." });
  }
  (req as any).user = user;
  next();
}

// 1. POST /api/auth/register
app.post("/api/auth/register", (req, res) => {
  const { id, name, pin } = req.body;
  if (!id || !name || !pin) {
    return res.status(400).json({ error: "All fields are required (User ID, Name, PIN/Password)." });
  }
  
  const sanitizedId = id.trim().toLowerCase();
  if (sanitizedId.length < 3 || !/^[a-z0-9_-]+$/.test(sanitizedId)) {
    return res.status(400).json({ error: "User ID must be at least 3 alphanumeric characters, underscores, or dashes." });
  }

  if (pin.length < 4) {
    return res.status(400).json({ error: "Security PIN/Password must be at least 4 characters." });
  }

  // Password hygiene complexity check
  if (pin.length >= 6 && !/(?=.*[0-9])(?=.*[a-zA-Z])/.test(pin)) {
    return res.status(400).json({ error: "Passwords 6+ characters long should contain both letters and digits for security." });
  }

  const db = readDb();
  if (db.users[sanitizedId]) {
    return res.status(400).json({ error: "User ID already exists. Please choose another one." });
  }

  // Cryptographically hash prior to storage
  const { salt, hash } = hashPassword(pin.trim());

  const newUser = {
    id: sanitizedId,
    name: name.trim(),
    pin: "[SECURED_HASHED]", // Eradicate plaintext PIN
    passwordHash: hash,
    salt: salt,
    createdAt: new Date().toISOString()
  };

  db.users[sanitizedId] = newUser;
  db.records[sanitizedId] = [];
  db.documents[sanitizedId] = [];
  writeDb(db);

  res.status(201).json({
    message: "Registration successful!",
    user: { id: newUser.id, name: newUser.name }
  });
});

// 2. POST /api/auth/login
app.post("/api/auth/login", (req, res) => {
  const { id, pin } = req.body;
  if (!id || !pin) {
    return res.status(400).json({ error: "Both User ID and Security PIN/Password are required." });
  }

  const sanitizedId = id.trim().toLowerCase();
  const db = readDb();
  const user = db.users[sanitizedId];

  if (!user) {
    return res.status(401).json({ error: "Invalid User ID or Password. Please try again." });
  }

  let verified = false;
  if (user.passwordHash && user.salt) {
    verified = verifyPassword(pin.trim(), user.salt, user.passwordHash);
  } else if (user.pin && user.pin === pin.trim()) {
    // Graceful automatic legacy migration to secure hashes
    const upgraded = hashPassword(pin.trim());
    user.passwordHash = upgraded.hash;
    user.salt = upgraded.salt;
    user.pin = "[SECURED_HASHED]";
    writeDb(db);
    verified = true;
  }

  if (!verified) {
    return res.status(401).json({ error: "Invalid User ID or PIN/Password. Please try again." });
  }

  res.json({
    message: "Login successful!",
    user: { id: user.id, name: user.name }
  });
});

// 2b. POST /api/auth/change-password - Secure Password Management Action
app.post("/api/auth/change-password", authenticate, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = (req as any).user.id;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Both Current Password and New Password are required." });
  }

  if (newPassword.length < 4) {
    return res.status(400).json({ error: "Your new password must be at least 4 characters long." });
  }

  // Password hygiene complexity check
  if (newPassword.length >= 6 && !/(?=.*[0-9])(?=.*[a-zA-Z])/.test(newPassword)) {
    return res.status(400).json({ error: "Passwords 6+ characters long should contain both letters and digits for privacy security." });
  }

  const db = readDb();
  const user = db.users[userId];

  if (!user) {
    return res.status(404).json({ error: "User profile not found." });
  }

  // Validate active password
  let matches = false;
  if (user.passwordHash && user.salt) {
    matches = verifyPassword(currentPassword.trim(), user.salt, user.passwordHash);
  } else if (user.pin && user.pin === currentPassword.trim()) {
    matches = true;
  }

  if (!matches) {
    return res.status(400).json({ error: "The Current Password you entered is incorrect." });
  }

  // Upgrade and store new hash securely
  const upgraded = hashPassword(newPassword.trim());
  user.passwordHash = upgraded.hash;
  user.salt = upgraded.salt;
  user.pin = "[SECURED_HASHED]"; // wipe plaintext

  writeDb(db);

  res.json({ message: "Password updated successfully!" });
});

// 3. GET /api/health-records - Retrieve records of logged-in user
app.get("/api/health-records", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const db = readDb();
  const userRecords = db.records[userId] || [];
  
  // Sort records descending by date
  const sorted = [...userRecords].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  res.json({ records: sorted });
});

// 4. POST /api/health-records - Add manual or extracted health record
app.post("/api/health-records", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const data = req.body;

  if (!data.date) {
    return res.status(400).json({ error: "A recording date is required." });
  }

  const db = readDb();
  if (!db.records[userId]) {
    db.records[userId] = [];
  }

  const recordId = "rec_" + Math.random().toString(36).substring(2, 11);
  const newRecord = {
    id: recordId,
    userId,
    date: data.date,
    bloodPressureSystolic: data.bloodPressureSystolic ? Number(data.bloodPressureSystolic) : undefined,
    bloodPressureDiastolic: data.bloodPressureDiastolic ? Number(data.bloodPressureDiastolic) : undefined,
    bloodSugar: data.bloodSugar ? Number(data.bloodSugar) : undefined,
    sugarType: data.sugarType || undefined,
    heartRate: data.heartRate ? Number(data.heartRate) : undefined,
    cholesterol: data.cholesterol ? Number(data.cholesterol) : undefined,
    weight: data.weight ? Number(data.weight) : undefined,
    bmi: data.bmi ? Number(data.bmi) : undefined,
    t3: data.t3 ? Number(data.t3) : undefined,
    tsh: data.tsh ? Number(data.tsh) : undefined,
    notes: data.notes ? String(data.notes).trim() : "",
    source: data.source || "manual",
    sourceFileName: data.sourceFileName || undefined,
    extractionInsights: data.extractionInsights || undefined,
    createdAt: new Date().toISOString()
  };

  db.records[userId].push(newRecord);
  writeDb(db);

  res.status(201).json({
    message: "Health record added successfully!",
    record: newRecord
  });
});

// 5. DELETE /api/health-records/:id - Delete a specific record
app.delete("/api/health-records/:id", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const recordId = req.params.id;

  const db = readDb();
  const userRecords = db.records[userId] || [];
  const index = userRecords.findIndex(r => r.id === recordId);

  if (index === -1) {
    return res.status(404).json({ error: "Record not found." });
  }

  userRecords.splice(index, 1);
  db.records[userId] = userRecords;
  writeDb(db);

  res.json({ message: "Record deleted successfully!" });
});

// Helper to parse dates like "June 10, 2026", "06/11/2026", "2026-06-11" from medical reports
function parseDateFromText(text: string): string | undefined {
  if (!text) return undefined;

  // 1. Check for standard ISO style "2026-06-11" or "2026/06/11"
  const isoMatch = text.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // 2. Check for "Month DD, YYYY" or "DD Month YYYY"
  const months: { [key: string]: string } = {
    jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03", apr: "04", april: "04",
    may: "05", jun: "06", june: "06", jul: "07", july: "07", aug: "08", august: "08", sep: "09", september: "09",
    oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12"
  };

  const monthRegexStr = Object.keys(months).join("|");
  
  // Case A: "June 10, 2026" or "June 10 2026" or "Jun 10, 2026"
  const m1 = text.match(new RegExp(`\\b(${monthRegexStr})\\s+([0-2]?\\d|3[01])\\s*,?\\s*(20\\d{2})\\b`, 'i'));
  if (m1) {
    const mNum = months[m1[1].toLowerCase().substring(0, 3)] || months[m1[1].toLowerCase()];
    const dStr = m1[2].padStart(2, '0');
    const yStr = m1[3];
    return `${yStr}-${mNum}-${dStr}`;
  }

  // Case B: "10 June 2026" or "10 Jun 2026" or "10-Jun-2026"
  const m2 = text.match(new RegExp(`\\b([0-2]?\\d|3[01])[- ](${monthRegexStr})[- ](20\\d{2})\\b`, 'i'));
  if (m2) {
    const mNum = months[m2[2].toLowerCase().substring(0, 3)] || months[m2[2].toLowerCase()];
    const dStr = m2[1].padStart(2, '0');
    const yStr = m2[3];
    return `${yStr}-${mNum}-${dStr}`;
  }

  // 3. Match of style "MM/DD/YYYY" or "DD/MM/YYYY" or "MM-DD-YYYY" or "DD-MM-YYYY"
  const slashMatch = text.match(/\b(0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])[-/](20\d{2})\b/);
  if (slashMatch) {
    const mStr = slashMatch[1].padStart(2, '0');
    const dStr = slashMatch[2].padStart(2, '0');
    const yStr = slashMatch[3];
    return `${yStr}-${mStr}-${dStr}`;
  }

  const slashMatchUS = text.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](20\d{2})\b/);
  if (slashMatchUS) {
    const dStr = slashMatchUS[1].padStart(2, '0');
    const mStr = slashMatchUS[2].padStart(2, '0');
    const yStr = slashMatchUS[3];
    return `${yStr}-${mStr}-${dStr}`;
  }

  return undefined;
}

// Local smart parsing failsafe for medical reports when Gemini API is rate-limited or key is missing
function extractMetricsLocally(text: string, isImageFallback: boolean = false) {
  if (isImageFallback) {
    return {
      date: undefined,
      bloodPressureSystolic: undefined,
      bloodPressureDiastolic: undefined,
      bloodSugar: undefined,
      sugarType: "fasting",
      heartRate: undefined,
      cholesterol: undefined,
      weight: undefined,
      bmi: undefined,
      t3: undefined,
      tsh: undefined,
      notes: "Failsafe offline tracker activated. Please manually input your values.",
      extractionInsights: "PulseKeep automatically switched to offline failsafe mode because the Gemini Cloud AI service is temporarily experiencing high demand or rate limits (503/429). Since visual OCR is handled in the cloud, please review and manually enter your report's parameters below to complete your record."
    };
  }

  const result: any = {
    date: parseDateFromText(text),
    bloodPressureSystolic: undefined,
    bloodPressureDiastolic: undefined,
    bloodSugar: undefined,
    sugarType: "fasting",
    heartRate: undefined,
    cholesterol: undefined,
    weight: undefined,
    bmi: undefined,
    t3: undefined,
    tsh: undefined,
    notes: "Extracted via smart offline clinical parser.",
    extractionInsights: "PulseKeep automatically switched to local secure parsing mode because the Gemini Cloud AI service is temporarily experiencing high demand or rate limits (503/429). Don't worry—your metrics were still securely parsed offline from your pasted report or uploaded PDF text! Please review and correct any anomalies before saving."
  };

  if (!text) return result;

  // 1. Blood pressure: e.g. "BP: 135/88" or "Blood Pressure: 120/80" or "BP 120-80"
  // Require that the numbers are accompanied by "bp", "vitals", "pressure", etc.
  // Or if there's no label, we check if they are realistic values and NOT a calendar date.
  const bpRegexes = [
    /(?:bp|blood\s+pressure|vitals|pressure|sys|dia)\s*[:=-]?\s*(\d{2,3})\s*[/|-]\s*(\d{2,3})/i,
    /(\d{2,3})\s*[/]\s*(\d{2,3})\s*(?:mm\s*hg|mmhg)/i
  ];
  let bpMatched = false;
  for (const regex of bpRegexes) {
    const match = text.match(regex);
    if (match) {
      const sys = parseInt(match[1], 10);
      const dia = parseInt(match[2], 10);
      if (sys >= 70 && dia >= 40 && sys > dia) {
        result.bloodPressureSystolic = sys;
        result.bloodPressureDiastolic = dia;
        bpMatched = true;
        break;
      }
    }
  }

  // Fallback direct match without labels, ONLY if numbers look like a sensible resting BP reading and NOT a calendar date (e.g. 12/08)
  if (!bpMatched) {
    const rawMatches = [...text.matchAll(/(\d{2,3})\s*[/]\s*(\d{2,3})/g)];
    for (const match of rawMatches) {
      const sys = parseInt(match[1], 10);
      const dia = parseInt(match[2], 10);
      // Realistic broad BP: systolic (75 to 230) and diastolic (40 to 130)
      if (sys >= 75 && sys <= 230 && dia >= 40 && dia <= 130 && sys > dia) {
        // Also check that it is not part of a standard date format
        const matchIdx = match.index || 0;
        const surrounding = text.substring(Math.max(0, matchIdx - 10), Math.min(text.length, matchIdx + match[0].length + 10));
        if (!/\d{4}[/|-]\d{1,2}[/|-]\d{1,2}/.test(surrounding) && !/\d{1,2}[/|-]\d{1,2}[/|-]\d{4}/.test(surrounding)) {
          result.bloodPressureSystolic = sys;
          result.bloodPressureDiastolic = dia;
          break;
        }
      }
    }
  }

  // 2. Blood Sugar / Glucose: matches "Glucose: 112" or "glucose reading of 105" or "blood sugar = 110" or "fasting glucose level: 98"
  // Limit to matches with a colon, equals, hyphen, or words like "level", "is", "of" before the number, or followed immediately by mg/dL or mmol/L.
  const glucoseRegexes = [
    /(?:glucose|sugar|blood\s+sugar|fasting|prandial|glucose\s+fasting)\s*(?:level|value|reading)?\s*[:=-]\s*(\d{2,3})\b/i,
    /(?:glucose|sugar|blood\s+sugar|fasting|prandial|glucose\s+fasting)\s+(?:is|of|at|reading)\s+(\d{2,3})\b/i,
    /\b(\d{2,3})\s*(?:mg\/dL|mg\/dl)\b/i
  ];
  for (const regex of glucoseRegexes) {
    const match = text.match(regex);
    if (match) {
      const val = parseFloat(match[1]);
      if (val >= 30 && val <= 600) {
        result.bloodSugar = val;
        break;
      }
    }
  }

  // Glucose mmol/L check
  const mmolMatch = text.match(/\b(\d+(?:\.\d+)?)\s*mmol\/[lL]\b/i);
  if (mmolMatch) {
    result.bloodSugar = Math.round(parseFloat(mmolMatch[1]) * 18 * 10) / 10;
  }

  // Determine sugar type based on content
  if (/fasting/i.test(text)) {
    result.sugarType = "fasting";
  } else if (/post-prandial|after\s+meal|post\s+meal/i.test(text)) {
    result.sugarType = "post-prandial";
  } else {
    result.sugarType = "random";
  }

  // 3. Heart Rate / Pulse: e.g. "Pulse: 68 bpm" or "Heart Rate: 72 bpm"
  const hrRegexes = [
    /(?:heart\s*rate|pulse|pulse\s*rate|bpm|hr)\s*[:=-]\s*(\d{2,3})\b/i,
    /(?:heart\s*rate|pulse|pulse\s*rate)\s+(?:is|of|at)\s+(\d{2,3})\b/i,
    /\b(\d{2,3})\s*(?:bpm|beats\/min|beats\s+per\s+minute)\b/i
  ];
  for (const regex of hrRegexes) {
    const match = text.match(regex);
    if (match) {
      const hr = parseInt(match[1], 10);
      if (hr >= 35 && hr <= 250) {
        result.heartRate = hr;
        break;
      }
    }
  }

  // 4. Cholesterol: e.g. "Total Cholesterol: 215 mg/dL"
  const cholRegexes = [
    /(?:cholesterol|total\s*cholesterol|ldl|hdl|chol|ldl-c)\s*[:=-]\s*(\d{2,3})\b/i,
    /(?:cholesterol|total\s*cholesterol|ldl|hdl|chol|ldl-c)\s+(?:is|of|at)\s+(\d{2,3})\b/i
  ];
  for (const regex of cholRegexes) {
    const match = text.match(regex);
    if (match) {
      const chol = parseInt(match[1], 10);
      if (chol >= 50 && chol <= 500) {
        result.cholesterol = chol;
        break;
      }
    }
  }

  // 5. Weight: Strict checks to prevent false matches from matching irrelevant words/numbers
  // Matches "Weight: 72" or "Weight - 84 kg" or "wt is 150 lbs" or "75 kg" with proper word boundaries
  const weightRegexes = [
    /\b(?:weight|wt)\s*[:=-]\s*(\d+(?:\.\d+)?)\s*(?:kg|lbs|kilograms|pounds)?\b/i,
    /\b(?:weight|wt)\s+(?:is|of|at)\s+(\d+(?:\.\d+)?)\s*(?:kg|lbs|kilograms|pounds)?\b/i,
    /\b(\d+(?:\.\d+)?)\s*(?:kg|lbs|kilograms|pounds)\b/i
  ];
  for (const regex of weightRegexes) {
    const match = text.match(regex);
    if (match) {
      const val = parseFloat(match[1]);
      // Detect if weight is in lbs or pounds
      const isLbs = /lbs|pounds/i.test(match[0]) || (match[2] && /lbs|pounds/i.test(match[2]));
      if (isLbs || val > 140) { // Standard threshold to convert lbs to kg
        result.weight = Math.round((val / 2.2) * 10) / 10;
      } else {
        result.weight = val;
      }
      break;
    }
  }

  // 6. Body Mass Index / BMI: matches "Body Mass Index: 26.2" or "BMI: 26.2"
  const bmiRegexes = [
    /\b(?:bmi|body\s*mass\s*index)\s*[:=-]\s*(\d+(?:\.\d+)?)\b/i,
    /\b(?:bmi|body\s*mass\s*index)\s+(?:is|of|at)\s+(\d+(?:\.\d+)?)\b/i
  ];
  for (const regex of bmiRegexes) {
    const match = text.match(regex);
    if (match) {
      const val = parseFloat(match[1]);
      if (val >= 10 && val <= 60) {
        result.bmi = val;
        break;
      }
    }
  }

  // 7. T3 (Triiodothyronine) thyroid parameter: matches e.g. "T3: 110" or "T3 Total: 1.4"
  const t3Regexes = [
    /\b(?:t3|triiodothyronine)\s*(?:total|free)?\s*[:=-]\s*(\d+(?:\.\d+)?)\b/i,
    /\b(?:t3|triiodothyronine)\s*(?:total|free)?\s+(?:is|of|at)\s+(\d+(?:\.\d+)?)\b/i
  ];
  for (const regex of t3Regexes) {
    const match = text.match(regex);
    if (match) {
      result.t3 = parseFloat(match[1]);
      break;
    }
  }

  // 8. TSH (Thyroid Stimulating Hormone): matches e.g. "TSH: 2.15" or "Thyrotropin: 1.8"
  const tshRegexes = [
    /\b(?:tsh|thyroid\s*stimulating\s*hormone|thyrotropin)\s*[:=-]\s*(\d+(?:\.\d+)?)\b/i,
    /\b(?:tsh|thyroid\s*stimulating\s*hormone|thyrotropin)\s+(?:is|of|at)\s+(\d+(?:\.\d+)?)\b/i
  ];
  for (const regex of tshRegexes) {
    const match = text.match(regex);
    if (match) {
      result.tsh = parseFloat(match[1]);
      break;
    }
  }

  // Doctor parsed notes
  const notesMatch = text.match(/(?:notes|physician\s*notes|comments|advised)\s*[:=-]\s*([^\n\r.]+)/i);
  if (notesMatch) {
    result.notes = notesMatch[1].trim();
  }

  return result;
}

// 6. POST /api/health-records/analyze - Gemini-powered medical report parser with offline failsafe
app.post("/api/health-records/analyze", authenticate, async (req, res) => {
  const { fileData, mimeType, fileName, textContent: initialTextContent } = req.body;

  if (!fileData && !initialTextContent) {
    return res.status(400).json({ error: "Missing both file content and copy-pasted text to analyze." });
  }

  let textContent = initialTextContent || "";

  // If a PDF is uploaded, extract its text locally on the server dynamically!
  const isPdf = fileData && (mimeType === "application/pdf" || (fileName && fileName.toLowerCase().endsWith(".pdf")));
  if (isPdf) {
    try {
      const buffer = Buffer.from(fileData, "base64");
      if (typeof pdf === "function") {
        const pdfData = await pdf(buffer);
        if (pdfData && pdfData.text) {
          console.log(`Extracted ${pdfData.text.length} characters of text from PDF client report locally.`);
          textContent = (textContent ? textContent + "\n" : "") + pdfData.text;
        }
      } else {
        console.warn("pdf-parse is not loaded as a function. Attending fallbacks or offline fallback parsing.");
      }
    } catch (pdfError) {
      console.error("Local PDF parsing error:", pdfError);
    }
  }

  try {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      console.warn("No GEMINI_API_KEY environment variable set. Activating offline heuristic parser.");
      const offlineResult = extractMetricsLocally(textContent, !textContent.trim());
      return res.json({ result: offlineResult });
    }

    // Initialize the Gemini client matching guidelines
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    // Construct the parts inside a proper Content structure conforming with @google/genai guides
    const parts: any[] = [];

    // Add visual content if image upload. If it is a PDF and we successfully extracted text locally, 
    // we omit the massive PDF base64 binary to prevent token limits, errors, and truncation.
    if (fileData && mimeType && !isPdf) {
      parts.push({
        inlineData: {
          mimeType,
          data: fileData // base64 string
        }
      });
    } else if (fileData && mimeType && isPdf && !textContent.trim()) {
      // Fallback: If local PDF extraction produced absolutely nothing, send the raw PDF to Gemini
      parts.push({
        inlineData: {
          mimeType,
          data: fileData
        }
      });
    }

    // Add textual content or contextual guidance (including extracted PDF text)
    let promptText = "Extract patient health parameters from this medical report. Fill in the requested JSON structure accurately.";
    if (textContent) {
      promptText += ` Here is a transcribed text of the report:\n\n${textContent}`;
    }
    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { parts },
      config: {
        systemInstruction: "You are an expert clinical laboratory analyzer and medical report interpreter. " +
          "Your absolute task is to parse numerical, vital health metrics and the report date from the provided document and output them as a structured JSON object. " +
          "Guidelines:\n" +
          "1. For 'date', extract the date that the medical report or vitals check was taken/conducted and format it strictly as 'YYYY-MM-DD' (e.g. '2026-06-11'). If no date is mentioned in the text or visual report, set it to null or omit it.\n" +
          "2. For 'bloodPressureSystolic' and 'bloodPressureDiastolic', locate values like 120/80 mmHg.\n" +
          "3. For 'bloodSugar', locate glucose measurements (mg/dL or mmol/L - if in mmol/L, convert to mg/dL by multiplying by 18, e.g. 5.5 mmol/L = 99 mg/dL). Infer the sugarType test: fasting, post-prandial (after meals) or random.\n" +
          "4. For 'heartRate', extract pulse or BPM values.\n" +
          "5. For 'cholesterol', extract total cholesterol, or LDL cholesterol in mg/dL.\n" +
          "6. For 'weight', extract the weight in kilograms (lbs converted to kg if in lbs - divided by 2.2).\n" +
          "7. For 'bmi', extract the Body Mass Index.\n" +
          "8. For 't3', extract Triiodothyronine (T3) thyroid hormone levels if available (typically around 60-200 ng/dL, or range 1.0-3.0 nmol/L).\n" +
          "9. For 'tsh', extract Thyroid Stimulating Hormone (TSH) thyroid hormone levels if available (typically range 0.4-4.5 mIU/L).\n" +
          "10. DO NOT invent parameters. If a parameter (such as weight, bmi, blood pressure, blood sugar, heart rate, cholesterol, t3, or tsh) is not explicitly and clearly written with a numeric value in the document, you MUST set its value in the JSON to null. Do not estimate, guess, or assume values under any circumstance.\n" +
          "11. Crucial: Put a detailed analysis in 'extractionInsights'. This is your clinical voice analyzing the numbers: Compare the parsed numbers to standard benchmarks (e.g., normal BP is <120/80; normal fasting glucose is 70-99 mg/dL; T3 80-200 ng/dL; TSH 0.4-4.0 mIU/L; elevated LDL cholesterol etc.). Write a warm, professional health guidance paragraph explaining what these results mean together, what values might need discussion with their primary care physician, and practical wellness habits. Be clear that this is an AI interpretation and they should consult a healthcare provider.\n" +
          "12. CRITICAL FOR INTEGRITY: You MUST keep the entire JSON response compact. Under absolutely no circumstance are you allowed to echo, copy-paste, or include high-volume base64 string data or raw binary representations in 'notes', 'extractionInsights', or any place. Keep 'extractionInsights' high-level and under 150 words.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            date: { type: Type.STRING, description: "Extract the report/vitals date mentioned in the document formatted strictly as YYYY-MM-DD (e.g. 2026-06-08)" },
            bloodPressureSystolic: { type: Type.INTEGER, description: "Systolic pressure" },
            bloodPressureDiastolic: { type: Type.INTEGER, description: "Diastolic pressure" },
            bloodSugar: { type: Type.NUMBER, description: "Glucose in mg/dL" },
            sugarType: { type: Type.STRING, enum: ["fasting", "post-prandial", "random"] },
            heartRate: { type: Type.INTEGER, description: "BPM" },
            cholesterol: { type: Type.INTEGER, description: "Cholesterol mg/dL" },
            weight: { type: Type.NUMBER, description: "Kilograms weight" },
            bmi: { type: Type.NUMBER, description: "BMI weight index" },
            t3: { type: Type.NUMBER, description: "T3 Thyroid level, e.g. 125" },
            tsh: { type: Type.NUMBER, description: "TSH Thyroid level, e.g. 1.8" },
            notes: { type: Type.STRING, description: "Short summary notes" },
            extractionInsights: { type: Type.STRING, description: "Professional clinical analysis of their metrics" }
          }
        }
      }
    });

    const outputText = response.text;
    if (!outputText) {
      console.warn("Empty response from Gemini API. Activating offline heuristic parser.");
      const offlineResult = extractMetricsLocally(textContent, !textContent.trim());
      return res.json({ result: offlineResult });
    }

    let cleanText = outputText.trim();
    // Safely extract the first matching JSON object structure {...}
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanText = jsonMatch[0];
    }

    const parsedResult = JSON.parse(cleanText);
    res.json({ result: parsedResult });

  } catch (error: any) {
    console.error("Gemini Extraction Error encountered:", error);
    
    // Check if it is a quota or general API issue to trigger beautiful offline fallback
    const errMsg = String(error.message || error);
    console.warn(`Encountered error during Gemini processing (${errMsg}). Activating robust offline heuristic failsafe parser.`);
    
    try {
      const offlineResult = extractMetricsLocally(textContent, !textContent.trim());
      res.json({ result: offlineResult });
    } catch (fallbackError: any) {
      res.status(500).json({
        error: "Both Gemini Cloud Extraction and Local Heuristic failsafe parsing failed: " + fallbackError.message
      });
    }
  }
});

// 7. GET /api/documents - Retrieve all files associated with user's profile
app.get("/api/documents", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const db = readDb();
  
  if (!db.documents) {
    db.documents = {};
  }
  
  const userDocs = db.documents[userId] || [];
  res.json({ documents: userDocs });
});

// 8. POST /api/documents/upload - Secure file upload with file validation and disk storage
app.post("/api/documents/upload", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const { fileName, mimeType, fileData } = req.body; // fileData is base64
  
  if (!fileName || !mimeType || !fileData) {
    return res.status(400).json({ error: "Missing required fields (fileName, mimeType, fileData)." });
  }

  // Allow any file type for storage, with safe low-case processing
  const normalizedMimeType = (mimeType || "application/octet-stream").toLowerCase();

  const cleanFileName = fileName.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const fileId = "file_" + Math.random().toString(36).substring(2, 11);
  const secureSubdir = path.join(UPLOADS_DIR, userId);
  
  // Storage management: Ensure patient secure folder exists
  if (!fs.existsSync(secureSubdir)) {
    fs.mkdirSync(secureSubdir, { recursive: true });
  }

  const physicalFileName = `${fileId}_${cleanFileName}`;
  const filePath = path.join(secureSubdir, physicalFileName);

  try {
    const buffer = Buffer.from(fileData, "base64");
    
    // File size limit validation: max 10MB to maintain server health
    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ error: "File exceeds maximum upload size (10MB limit)." });
    }

    fs.writeFileSync(filePath, buffer);

    const db = readDb();
    if (!db.documents) {
      db.documents = {};
    }
    if (!db.documents[userId]) {
      db.documents[userId] = [];
    }

    const documentRecord = {
      id: fileId,
      userId,
      fileName: cleanFileName,
      mimeType: normalizedMimeType,
      size: buffer.length,
      securePath: physicalFileName,
      uploadedAt: new Date().toISOString()
    };

    db.documents[userId].push(documentRecord);
    writeDb(db);

    res.status(201).json({
      message: "Document uploaded and secured successfully!",
      document: documentRecord
    });

  } catch (error: any) {
    console.error("Secure File Write Error:", error);
    res.status(500).json({ error: "Failed to persist document securely: " + error.message });
  }
});

// 9. GET /api/documents/download/:id - Private authenticated file downloader
app.get("/api/documents/download/:id", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const fileId = req.params.id;

  const db = readDb();
  if (!db.documents || !db.documents[userId]) {
    return res.status(404).json({ error: "File record not found." });
  }

  const doc = db.documents[userId].find(d => d.id === fileId);
  if (!doc) {
    return res.status(404).json({ error: "Access denied or file does not exist." });
  }

  const filePath = path.join(UPLOADS_DIR, userId, doc.securePath);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Physical file was not found on server." });
  }

  // Set appropriate headers and send file privately
  res.setHeader("Content-Type", doc.mimeType);
  res.setHeader("Content-Disposition", `inline; filename="${doc.fileName}"`);
  res.sendFile(filePath);
});

// 10. DELETE /api/documents/:id - Secure delete file from ledger and physical storage
app.delete("/api/documents/:id", authenticate, (req, res) => {
  const userId = (req as any).user.id;
  const fileId = req.params.id;

  const db = readDb();
  if (!db.documents || !db.documents[userId]) {
    return res.status(404).json({ error: "Document not found." });
  }

  const docIndex = db.documents[userId].findIndex(d => d.id === fileId);
  if (docIndex === -1) {
    return res.status(404).json({ error: "Unauthorized or document record not found." });
  }

  const doc = db.documents[userId][docIndex];
  const filePath = path.join(UPLOADS_DIR, userId, doc.securePath);

  // Remove physical file safely if exists
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.error("Error unlinking file on delete:", err);
    }
  }

  // Remove database row
  db.documents[userId].splice(docIndex, 1);
  writeDb(db);

  res.json({ message: "Document completely eliminated from PulseKeep vault." });
});

// Setup Vite Dev server or Serve compiled visual app
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite running in development mode");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PulseKeep Server listening on http://localhost:${PORT}`);
  });
}

startServer();
