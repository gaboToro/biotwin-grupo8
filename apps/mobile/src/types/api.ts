// Contratos TypeScript alineados 1 a 1 con Confluence DOC-09

export type PlanTier = 'FREE' | 'PLUS';
export type HealthStatus = 'OPTIMAL' | 'ATTENTION' | 'HIGH';
export type BodyZoneId = 'HEART' | 'METABOLISM' | 'KIDNEYS' | 'MUSCLE';
export type ExamFileType = 'PDF' | 'JPG' | 'PNG';
export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type BiomarkerCode =
  | 'TRIGLYCERIDES'
  | 'HBA1C'
  | 'GLUCOSE'
  | 'BP'
  | 'CREATININE';

// --- 1. Autenticación y Perfil (01A, 01B, 06A, 06B) ---
export interface UserSummary {
  id: string;
  fullName: string;
  email: string;
  planTier: PlanTier;
}

export interface RegisterPayload {
  fullName: string;
  nationalId: string;
  email: string;
  password: string;
  lopdpAccepted: boolean;
}

export interface LoginPayload {
  identifier: string; // Correo electrónico o número de cédula
  password: string;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
}

export interface BodyMetrics {
  measuredAt: string;
  weightKg: number;
  weightDeltaKg: number;
  bodyFatPct: number;
  muscleMassPct: number;
  bmi: number;
}

export interface ProfileResponse {
  user: Omit<UserSummary, 'id'>;
  metrics: BodyMetrics | null;
  sensorsEnabled: boolean;
}

export interface UpdateProfilePayload {
  fullName?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface UpdateProfileResponse {
  updated: boolean;
  user: {
    fullName: string;
    email: string;
  };
}

// --- 2. Exámenes Médicos Foto/PDF (02, 04A, 04B) ---
export interface UploadExamAsset {
  uri: string;
  name: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
}

export interface UploadExamResponse {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  biomarkersCount: number;
  status: HealthStatus;
}

export interface ExamListItem {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  outOfTargetCount: number;
}

export interface BiomarkerReading {
  code: BiomarkerCode;
  name: string;
  value: number | string;
  unit: string;
  targetLabel: string;
  status: HealthStatus;
  inTarget: boolean;
  scaleMin?: number;
  scaleTargetMin?: number;
  scaleTargetMax?: number;
  scaleMax?: number;
}

export interface ExamDetail {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  fileUrl?: string;
  biomarkers: BiomarkerReading[];
}

// --- 3. Gemelo Digital y Recomendaciones (03 · Salud) ---
export interface HabitRecommendation {
  title: string;
  detail: string;
}

export interface BodyZoneSummary {
  zone: BodyZoneId;
  label: string;
  status: HealthStatus;
  summary: string;
  habits: HabitRecommendation[];
  ethicalAlert: string;
  requiresDoctor: boolean;
}

export interface DigitalTwinSummaryResponse {
  lastUpdated: string | null;
  clinicSourceLabel: string;
  zones: BodyZoneSummary[];
}

// --- 4. Actividad Física, Plan y Recompensas (05, 07, 08) ---
export interface WeekDayProgress {
  day: 'Lun' | 'Mar' | 'Mié' | 'Jue' | 'Vie' | 'Sáb' | 'Dom';
  done: boolean;
  isToday?: boolean;
}

export interface RewardItem {
  id: string;
  title: string;
  sponsor: string;
  validityLabel: string;
  locked: boolean;
}

export interface StepsSyncPayload {
  date: string;
  steps: number;
  sleepHours: number | null;
}

export interface PlanActivityResponse {
  todaySteps: number;
  dailyGoal: number;
  remainingSteps: number;
  estimatedMinutesLeft: number;
  completedDaysThisWeek: number;
  requiredDaysForReward: number;
  weekDays: WeekDayProgress[];
  rewardsUnlocked: boolean;
  rewards: RewardItem[];
}

export interface RedeemRewardResponse {
  sentToEmail: string;
  expiresInDays: number;
  message: string;
}
