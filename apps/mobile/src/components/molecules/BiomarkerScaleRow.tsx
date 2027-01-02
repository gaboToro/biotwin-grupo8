import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { BiomarkerReading } from '../../types';
import { clampPercentage } from '../../utils/formatters';
import { AppText } from '../atoms';

const statusMeta = {
  OPTIMAL: { symbol: '●', label: 'Óptimo', color: colors.status.optimal.text },
  ATTENTION: { symbol: '▲', label: 'Atención', color: colors.status.attention.text },
  HIGH: { symbol: '◆', label: 'Fuera de rango', color: colors.status.high.text },
} as const;

interface BiomarkerScaleRowProps {
  reading: BiomarkerReading;
}

// Molécula de biomarcador fiel a Figma V7: valor, meta, semáforo y regla de rango opcional
export function BiomarkerScaleRow({ reading }: BiomarkerScaleRowProps) {
  const meta = statusMeta[reading.status];
  const numericVal = typeof reading.value === 'number' ? reading.value : null;
  const hasScale =
    numericVal !== null &&
    reading.scaleMin !== undefined &&
    reading.scaleMax !== undefined &&
    reading.scaleTargetMin !== undefined &&
    reading.scaleTargetMax !== undefined;

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.leftCol}>
          <AppText variant="bodySemiBold">{reading.name}</AppText>
          <AppText variant="caption" tone="muted">
            {reading.targetLabel}
          </AppText>
        </View>
        <View style={styles.rightCol}>
          <View style={styles.valueRow}>
            <AppText variant="h2" style={styles.valueText}>
              {String(reading.value)}
            </AppText>
            <AppText variant="caption" tone="muted">
              {reading.unit}
            </AppText>
          </View>
          <AppText variant="captionSemiBold" style={{ color: meta.color }}>
            {meta.symbol} {meta.label}
          </AppText>
        </View>
      </View>

      {hasScale ? (
        <BiomarkerRuler
          value={numericVal}
          min={reading.scaleMin!}
          max={reading.scaleMax!}
          targetMin={reading.scaleTargetMin!}
          targetMax={reading.scaleTargetMax!}
        />
      ) : null}
    </View>
  );
}

function BiomarkerRuler({
  value,
  min,
  max,
  targetMin,
  targetMax,
}: {
  value: number;
  min: number;
  max: number;
  targetMin: number;
  targetMax: number;
}) {
  const targetStartPct = clampPercentage(targetMin, min, max);
  const targetEndPct = clampPercentage(targetMax, min, max);
  const valuePct = clampPercentage(value, min, max);

  return (
    <View style={styles.rulerWrap}>
      <View style={styles.track}>
        {/* Segmento verde que representa el rango saludable */}
        <View
          style={[
            styles.targetBar,
            {
              left: `${targetStartPct}%`,
              width: `${Math.max(2, targetEndPct - targetStartPct)}%`,
            },
          ]}
        />
        {/* Aguja vertical con el resultado actual del paciente */}
        <View style={[styles.needle, { left: `${valuePct}%` }]} />
      </View>

      <View style={styles.labelsRow}>
        <AppText variant="micro" tone="muted">
          {targetMin === min ? `${min}` : `${min}`}
        </AppText>
        <AppText variant="micro" tone="muted">
          {targetMin === min ? `${targetMax}` : `${targetMin}–${targetMax}`}
        </AppText>
        <AppText variant="micro" tone="muted">
          {`${max}`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  leftCol: {
    flex: 1,
    gap: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  valueText: {
    letterSpacing: -0.3,
  },
  rulerWrap: {
    marginTop: 2,
    gap: 4,
  },
  track: {
    height: 4,
    backgroundColor: colors.border.default,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  targetBar: {
    position: 'absolute',
    height: 4,
    backgroundColor: colors.status.optimal.text,
    borderRadius: 2,
  },
  needle: {
    position: 'absolute',
    width: 3,
    height: 16,
    borderRadius: 1.5,
    backgroundColor: colors.text.primary,
    marginLeft: -1.5,
    top: -6,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
