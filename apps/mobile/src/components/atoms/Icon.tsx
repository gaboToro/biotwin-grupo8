import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';

export type IconName = keyof typeof Ionicons.glyphMap;

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

// Átomo de ícono: centraliza la librería para poder cambiarla en un solo lugar
export function Icon({ name, size = 20, color = colors.text.primary }: IconProps) {
  return <Ionicons name={name} size={size} color={color} />;
}
