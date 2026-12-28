import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { HealthStatus } from '../../types';
import { AppText, StatusBadge } from '../atoms';

interface StatusCardProps {
  title: string;
  value: string;
  hint?: string; // Meta u observación (por ejemplo "Meta: menos de 150")
  status: HealthStatus;
}

// Molécula tarjeta de resultado: nombre, valor y semáforo de estado
export function StatusCard({ title, value, hint, status }: StatusCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <AppText variant="bodySemiBold" style={styles.title}>
          {title}
        </AppText>
        <StatusBadge status={status} />
      </View>
      <AppText variant="h2">{value}</AppText>
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.background,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border.control,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1 },
});
