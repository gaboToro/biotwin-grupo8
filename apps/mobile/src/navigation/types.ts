// Rutas tipadas de navegación alineadas al flujo final Figma V7

export type AuthStackParamList = {
  Login: undefined;    // 01A · Iniciar sesión
  Register: undefined; // 01B · Crear cuenta
};

export type MainTabParamList = {
  Salud: undefined;    // 03 · Salud (Gemelo digital)
  Examenes: undefined; // 04 · Exámenes subidos
  Plan: undefined;     // 05 · Plan y actividad física
};

export type RootStackParamList = {
  MainTabs: undefined;
  UploadExam: undefined;        // 02 · Subir exámenes (Foto / PDF)
  ExamDetail: { examId: string }; // 04B · Detalle de examen abierto
  Profile: undefined;           // 06A · Perfil
  PersonalInfo: undefined;      // 06B · Información personal
  GoalReached: undefined;       // 07 · Meta cumplida
  Plus: undefined;              // 08 · BioTwin Plus
};
