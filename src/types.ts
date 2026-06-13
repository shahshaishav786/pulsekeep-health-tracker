export interface User {
  id: string; // unique user ID
  name: string;
  pin: string;
  createdAt: string;
}

export interface HealthRecord {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  bloodSugar?: number; // mg/dL
  sugarType?: 'fasting' | 'post-prandial' | 'random';
  heartRate?: number; // bpm
  cholesterol?: number; // mg/dL
  weight?: number; // kg
  bmi?: number;
  t3?: number; // ng/dL
  tsh?: number; // mIU/L
  notes?: string;
  source: 'manual' | 'extracted';
  sourceFileName?: string;
  extractionInsights?: string;
  createdAt: string;
}

export interface ExtractionResult {
  date?: string; // YYYY-MM-DD
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  bloodSugar?: number;
  sugarType?: 'fasting' | 'post-prandial' | 'random';
  heartRate?: number;
  cholesterol?: number;
  weight?: number;
  bmi?: number;
  t3?: number;
  tsh?: number;
  notes?: string;
  extractionInsights?: string;
}
