import React from 'react';
import { Text, TextProps } from 'react-native';
import { colors, typography } from '../../theme';

type TextVariant = keyof typeof typography;
type TextTone = 'primary' | 'secondary' | 'muted' | 'inverse';

interface AppTextProps extends TextProps {
  variant?: TextVariant; // Estilo tipográfico de Figma V7 (h1, body, caption...)
  tone?: TextTone; // Color semántico del texto
}

// Átomo base de texto: todas las pantallas deben usarlo en vez de <Text> suelto
export function AppText({ variant = 'body', tone = 'primary', style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[typography[variant], { color: colors.text[tone] }, style]} />;
}
