// Archivo puerta (barrel): unifica colores, fuentes y medidas en una sola importación
import { colors } from './colors';
import { fontFamilies, typography } from './typography';
import { radii, sizes, spacing } from './spacing';

export const theme = {
  colors,
  fontFamilies,
  typography,
  spacing,
  radii,
  sizes,
} as const;

export { colors, fontFamilies, typography, spacing, radii, sizes };
export type AppTheme = typeof theme;
