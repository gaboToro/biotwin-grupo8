import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { HealthStatus } from '../../types';
import { AppText } from './AppText';

// Símbolo + texto para no depender solo del color (accesibilidad)
const statusConfig = {
  OPTIMAL: { symbol: '●', label: 'Óptimo', ...colors.status.optimal },
  ATTENTION: { symbol: '▲', label: 'Atención', ...colors.status.attention },
  HIGH: { symbol: '◆', label: 'Alto', ...colors.status.high },
} as const;

interface StatusBadgeProps {
  status: HealthStatus;
}

// Átomo de estado de salud: semáforo Óptimo / Atención / Alto
export function StatusBadge({ status }: StatusBadgeProps) {
  const cfg = statusConfig[status];
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <AppText variant="badge" style={{ color: cfg.text }}>
        {cfg.symbol} {cfg.label}
      </AppText>
    </View>
  );
}

interface PillProps {
  label: string;
}

// Átomo píldora informativa (por ejemplo "2 listos · 2.0 MB")
export function Pill({ label }: PillProps) {
  return (
    <View style={styles.pill}>
      <AppText variant="micro" style={{ color: colors.brand.primary }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.pillBg,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
});
