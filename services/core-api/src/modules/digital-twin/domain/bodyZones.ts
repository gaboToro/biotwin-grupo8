export const BODY_ZONES = ['HEART', 'METABOLISM', 'KIDNEYS', 'MUSCLE'] as const;
export const ZONE_STATUSES = ['OPTIMAL', 'ATTENTION', 'HIGH'] as const;

// Evaluación de ai-rag-api: se devuelve al paciente sin cambios
export interface BodyZoneSummary {
  zone: (typeof BODY_ZONES)[number];
  label: string;
  status: (typeof ZONE_STATUSES)[number];
  summary: string;
  habits: Array<{ title: string; detail: string }>;
  ethicalAlert: string;
  requiresDoctor: boolean;
}

export type TwinZones = readonly BodyZoneSummary[];
