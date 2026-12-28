// Escala tipográfica estricta del sistema de diseño Figma V7
export const fontFamilies = {
  headingBold: 'PlusJakartaSans_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const typography = {
  heroMetric: {
    fontFamily: fontFamilies.headingBold,
    fontSize: 44,
    lineHeight: 48,
  },
  h1: {
    fontFamily: fontFamilies.headingBold,
    fontSize: 24,
    lineHeight: 30,
  },
  h2: {
    fontFamily: fontFamilies.headingBold,
    fontSize: 20,
    lineHeight: 24,
  },
  h3: {
    fontFamily: fontFamilies.headingBold,
    fontSize: 17,
    lineHeight: 24,
  },
  body: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  bodySemiBold: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  captionSemiBold: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  micro: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  badge: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    lineHeight: 14,
  },
} as const;
