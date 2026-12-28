// Espaciados, márgenes de pantalla y radios de borde según Figma V7
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenHorizontal: 24, // Margen lateral estándar en el lienzo de 390px
} as const;

export const radii = {
  control: 8,           // Botones, inputs y badges de archivo (PDF/JPG)
  card: 12,             // Bandeja unificada de carga y tarjetas destacadas
  avatar: 18,           // Botón circular de Perfil (36x36)
  sheet: 24,            // Panel inferior deslizable (Bottom Sheet en 03 · Salud)
  pill: 999,            // Contadores redondeados
} as const;

export const sizes = {
  buttonHeight: 48,
  compactButtonHeight: 46,
  inputHeight: 48,
  profileButton: 36,
  bottomTabHeight: 82,
  maxUploadBytes: 5 * 1024 * 1024, // Límite estricto de seguridad: 5 MB (ADR-08)
} as const;
