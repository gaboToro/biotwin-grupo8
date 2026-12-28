// Paleta oficial extraída del prototipo final Figma V7 de BioTwin
export const colors = {
  brand: {
    primary: '#0F766E',      // Verde clínico principal (botones primarios y pestaña activa)
    primarySoft: '#F0FDFA',  // Fondo suave (botón de perfil, badge JPG)
    pillBg: '#CCFBF1',       // Píldoras informativas ("2 listos · 2.0 MB", "4 de 5 días")
  },
  surface: {
    background: '#FFFFFF',   // Fondo principal limpio de pantallas
    subtle: '#F6F9FC',       // Secciones inferiores, zona de carga y fondo anatómico
    headerBand: '#F8FAFC',   // Cabeceras y pies integrados en tarjetas (ej. Bandeja de carga)
  },
  border: {
    light: '#F1F5F9',        // Divisores internos finos entre filas acopladas
    default: '#E2E8F0',      // Divisores principales y bordes suaves
    control: '#CBD5E1',      // Bordes de inputs, tarjetas y botones secundarios
    dashed: '#94A3B8',       // Borde punteado de zona de captura Foto/PDF
  },
  text: {
    primary: '#0F172A',      // Títulos y valores principales
    secondary: '#475569',    // Párrafos explicativos
    muted: '#64748B',        // Subtítulos, etiquetas secundarias y pestañas inactivas
    placeholder: '#94A3B8',  // Iconos de cierre y texto deshabilitado
    inverse: '#FFFFFF',      // Texto sobre botones primarios o tarjeta BioTwin Plus
  },
  status: {
    optimal: {
      text: '#15803D',       // Círculo verde "Óptimo"
      bg: '#F0FDF4',
    },
    attention: {
      text: '#D97706',       // Triángulo ámbar "Atención" / "Límite"
      bg: '#FFFBEB',
    },
    high: {
      text: '#B91C1C',       // Rombo rojo "Alto" y acciones destructivas (Eliminar cuenta / PDF)
      bg: '#FEF2F2',
      border: '#FECACA',
    },
  },
} as const;

export type AppColors = typeof colors;
