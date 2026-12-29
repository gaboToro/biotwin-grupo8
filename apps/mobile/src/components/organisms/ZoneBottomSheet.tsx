import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { BodyZoneSummary, HealthStatus } from '../../types';
import { AppText, Button, Icon } from '../atoms';

const statusMeta: Record<HealthStatus, { symbol: string; label: string; color: string }> = {
  OPTIMAL: { symbol: '●', label: 'Óptimo', color: colors.status.optimal.text },
  ATTENTION: { symbol: '▲', label: 'Atención', color: colors.status.attention.text },
  HIGH: { symbol: '◆', label: 'Alto', color: colors.status.high.text },
};

interface ZoneBottomSheetProps {
  zone: BodyZoneSummary;
  onClose: () => void;
  onScheduleDoctor?: () => void;
}

// Organismo panel inferior deslizable con recomendaciones éticas por zona (Figma V7 234:721)
export function ZoneBottomSheet({ zone, onClose, onScheduleDoctor }: ZoneBottomSheetProps) {
  const meta = statusMeta[zone.status];

  return (
    <View style={styles.sheet}>
      {/* Tirador superior */}
      <View style={styles.handle} />

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <AppText variant="h1">{zone.label}</AppText>
            <AppText variant="captionSemiBold" style={{ color: meta.color }}>
              {meta.symbol} {meta.label}
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar recomendación"
            hitSlop={8}
            style={styles.closeBtn}
            onPress={onClose}
          >
            <Icon name="close" size={20} color={colors.text.primary} />
          </Pressable>
        </View>

        <AppText variant="body" tone="secondary">
          {zone.summary}
        </AppText>

        {/* Lista de hábitos recomendados */}
        <View style={styles.habitsList}>
          {zone.habits.map((habit, index) => (
            <View
              key={`${habit.title}-${index}`}
              style={[
                styles.habitRow,
                index < zone.habits.length - 1 && styles.habitDivider,
              ]}
            >
              <AppText variant="bodySemiBold">{habit.title}</AppText>
              <AppText variant="caption" tone="secondary">
                {habit.detail}
              </AppText>
            </View>
          ))}
        </View>

        {/* Nota ética o acción de cita médica en riesgo alto */}
        {zone.requiresDoctor && onScheduleDoctor ? (
          <Button
            label="Agendar cita médica"
            variant="destructive"
            icon="medkit-outline"
            onPress={onScheduleDoctor}
          />
        ) : (
          <AppText variant="micro" tone="muted">
            {zone.ethicalAlert}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface.background,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderColor: colors.border.default,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.screenHorizontal,
    elevation: 10,
    shadowColor: colors.text.primary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.control,
    marginBottom: spacing.md,
  },
  content: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.avatar,
    backgroundColor: colors.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitsList: {
    gap: 0,
  },
  habitRow: {
    paddingVertical: 10,
    gap: 2,
  },
  habitDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
});
