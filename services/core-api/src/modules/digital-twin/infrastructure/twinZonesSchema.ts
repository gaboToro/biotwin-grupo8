import { z } from 'zod';
import { BODY_ZONES, ZONE_STATUSES } from '../domain/bodyZones';

// Las 4 zonas exactas, sin repetir. Se usa con la respuesta de la IA y con la caché
export const twinZonesSchema = z
  .array(
    z.object({
      zone: z.enum(BODY_ZONES),
      label: z.string(),
      status: z.enum(ZONE_STATUSES),
      summary: z.string(),
      habits: z.array(z.object({ title: z.string(), detail: z.string() })),
      ethicalAlert: z.string(),
      requiresDoctor: z.boolean(),
    })
  )
  .length(BODY_ZONES.length)
  .refine((zones) => new Set(zones.map(({ zone }) => zone)).size === BODY_ZONES.length);
