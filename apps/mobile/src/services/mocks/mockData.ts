import {
  DigitalTwinSummaryResponse,
  ExamDetail,
  ExamListItem,
  PlanActivityResponse,
  ProfileResponse,
  UserSummary,
} from '../../types';

// Estado simulado en memoria fiel a los datos de María Castro en Figma V7
export const mockState: {
  user: UserSummary;
  profile: ProfileResponse;
  exams: ExamDetail[];
  twin: DigitalTwinSummaryResponse;
  plan: PlanActivityResponse;
} = {
  user: {
    id: 'usr-maria-castro-01',
    fullName: 'María Castro',
    email: 'maria.castro@salud.ec',
    planTier: 'FREE',
  },
  profile: {
    user: {
      fullName: 'María Castro',
      email: 'maria.castro@salud.ec',
      planTier: 'FREE',
    },
    metrics: {
      measuredAt: '14 nov 2026',
      weightKg: 82.4,
      weightDeltaKg: -1.2,
      bodyFatPct: 27.4,
      muscleMassPct: 33.8,
      bmi: 26.8,
    },
    sensorsEnabled: true,
  },
  exams: [
    {
      id: 'exam-2026-11-14',
      fileName: 'Laboratorio_Sangre_14nov.pdf',
      fileType: 'PDF',
      uploadedAt: '2026-11-14T10:30:00Z',
      biomarkers: [
        {
          code: 'TRIGLYCERIDES',
          name: 'Triglicéridos (grasas)',
          value: 212,
          unit: 'mg/dL',
          targetLabel: 'Meta: menos de 150',
          status: 'HIGH',
          inTarget: false,
          scaleMin: 0,
          scaleTargetMin: 0,
          scaleTargetMax: 150,
          scaleMax: 300,
        },
        {
          code: 'HBA1C',
          name: 'HbA1c (azúcar 3 meses)',
          value: 6.1,
          unit: '%',
          targetLabel: 'Meta: menos de 5.7',
          status: 'ATTENTION',
          inTarget: false,
          scaleMin: 4,
          scaleTargetMin: 4,
          scaleTargetMax: 5.7,
          scaleMax: 8,
        },
        {
          code: 'GLUCOSE',
          name: 'Glucosa en ayunas',
          value: 114,
          unit: 'mg/dL',
          targetLabel: 'Meta: de 70 a 99',
          status: 'ATTENTION',
          inTarget: false,
          scaleMin: 50,
          scaleTargetMin: 70,
          scaleTargetMax: 99,
          scaleMax: 160,
        },
        {
          code: 'BP',
          name: 'Presión arterial',
          value: '118/76',
          unit: 'mmHg',
          targetLabel: 'Meta: menos de 120/80',
          status: 'OPTIMAL',
          inTarget: true,
        },
        {
          code: 'CREATININE',
          name: 'Creatinina (riñones)',
          value: 0.9,
          unit: 'mg/dL',
          targetLabel: 'Meta: de 0.6 a 1.1',
          status: 'OPTIMAL',
          inTarget: true,
        },
      ],
    },
    {
      id: 'exam-2026-10-10',
      fileName: 'Foto_control_presion.jpg',
      fileType: 'JPG',
      uploadedAt: '2026-10-10T08:45:00Z',
      biomarkers: [
        {
          code: 'BP',
          name: 'Presión arterial',
          value: '120/78',
          unit: 'mmHg',
          targetLabel: 'Meta: menos de 120/80',
          status: 'OPTIMAL',
          inTarget: true,
        },
      ],
    },
  ],
  twin: {
    lastUpdated: '14 nov',
    clinicSourceLabel: 'Datos de Clínica Central, 14 nov',
    zones: [
      {
        zone: 'HEART',
        label: 'Corazón',
        status: 'OPTIMAL',
        summary: 'Tu presión arterial se mantiene dentro del rango saludable.',
        habits: [
          {
            title: 'Mantén tus caminatas diarias',
            detail: 'Sostener entre 6,000 y 8,000 pasos protege tu salud cardiovascular.',
          },
        ],
        ethicalAlert: 'Valores en meta. Continúa con tus controles preventivos regulares.',
        requiresDoctor: false,
      },
      {
        zone: 'METABOLISM',
        label: 'Metabolismo',
        status: 'ATTENTION',
        summary: 'Tu azúcar y grasas salieron un poco altos. Estos hábitos ayudan a bajarlos:',
        habits: [
          {
            title: 'Camina 8,000 pasos al día',
            detail: 'Ayuda a bajar tu azúcar y grasas en unos 3 meses.',
          },
          {
            title: 'Cambia las bebidas dulces por agua',
            detail: 'Hábito que mejor funcionó en casos como el tuyo.',
          },
        ],
        ethicalAlert: 'Riesgo leve. Si un valor pasa a alerta, agenda cita médica.',
        requiresDoctor: false,
      },
      {
        zone: 'KIDNEYS',
        label: 'Riñones',
        status: 'OPTIMAL',
        summary: 'Tu nivel de creatinina refleja una filtración renal adecuada.',
        habits: [
          {
            title: 'Hidratación constante con agua pura',
            detail: 'Tomar agua durante el día favorece el equilibrio renal.',
          },
        ],
        ethicalAlert: 'Valores óptimos según tu último examen.',
        requiresDoctor: false,
      },
      {
        zone: 'MUSCLE',
        label: 'Músculo',
        status: 'OPTIMAL',
        summary: 'Tu porcentaje de masa muscular (33.8 %) está en nivel óptimo.',
        habits: [
          {
            title: 'Constancia en tu actividad semanal',
            detail: 'El movimiento diario conserva tu masa muscular activa.',
          },
        ],
        ethicalAlert: 'Sin alertas musculares activas.',
        requiresDoctor: false,
      },
    ],
  },
  plan: {
    todaySteps: 7420,
    dailyGoal: 8000,
    remainingSteps: 580,
    estimatedMinutesLeft: 6,
    completedDaysThisWeek: 4,
    requiredDaysForReward: 5,
    weekDays: [
      { day: 'Lun', done: true },
      { day: 'Mar', done: true },
      { day: 'Mié', done: true },
      { day: 'Jue', done: true },
      { day: 'Vie', done: false, isToday: true },
      { day: 'Sáb', done: false },
      { day: 'Dom', done: false },
    ],
    rewardsUnlocked: false,
    rewards: [
      {
        id: 'rew-andar-10',
        title: '10 % en zapatos para caminar',
        sponsor: 'Ofrecido por Andar',
        validityLabel: 'Ofrecido por Andar. Vence en 30 días.',
        locked: true,
      },
      {
        id: 'rew-gota-50',
        title: 'Botella de agua a mitad de precio',
        sponsor: 'Ofrecido por Gota',
        validityLabel: 'Ofrecido por Gota. Vence en 30 días.',
        locked: true,
      },
      {
        id: 'rew-farmacia-bp',
        title: 'Toma de presión gratis',
        sponsor: 'En farmacias aliadas',
        validityLabel: 'En farmacias aliadas. Vence en 30 días.',
        locked: true,
      },
    ],
  },
};

export const getMockExamList = (): ExamListItem[] =>
  mockState.exams.map((exam) => ({
    id: exam.id,
    fileName: exam.fileName,
    fileType: exam.fileType,
    uploadedAt: exam.uploadedAt,
    outOfTargetCount: exam.biomarkers.filter((b) => !b.inTarget).length,
  }));
