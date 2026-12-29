import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { ExamFileType } from '../../types';
import { AppText, Icon, IconName } from '../atoms';

interface ExamFileRowProps {
  fileName: string;
  fileType: ExamFileType;
  meta?: string; // Tamaño o fecha de subida
  onRemove?: () => void; // Si existe, muestra el botón para quitar o eliminar
  removeIcon?: IconName; // Por defecto "close" (bandeja de carga) o "trash-outline" (historial)
  onPress?: () => void; // Si existe, la fila es tocable (abrir examen)
}

// Molécula fila de archivo: tipo (PDF/JPG/PNG), nombre y acciones opcionales
export function ExamFileRow({
  fileName,
  fileType,
  meta,
  onRemove,
  removeIcon = 'close',
  onPress,
}: ExamFileRowProps) {
  const isPdf = fileType === 'PDF';
  const tag = isPdf
    ? colors.status.high
    : { text: colors.brand.primary, bg: colors.brand.primarySoft };
  const isTrash = removeIcon === 'trash-outline';

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.tag, { backgroundColor: tag.bg }]}>
        <AppText variant="badge" style={{ color: tag.text }}>
          {fileType}
        </AppText>
      </View>
      <View style={styles.info}>
        <AppText variant="bodySemiBold" numberOfLines={1}>
          {fileName}
        </AppText>
        {meta ? (
          <AppText variant="caption" tone="muted">
            {meta}
          </AppText>
        ) : null}
      </View>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isTrash ? 'Eliminar examen' : 'Quitar archivo'}
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation?.();
            onRemove();
          }}
        >
          <Icon
            name={removeIcon}
            size={20}
            color={isTrash ? colors.status.high.text : colors.text.placeholder}
          />
        </Pressable>
      ) : null}
      {onPress ? (
        <Icon name="chevron-forward" size={20} color={colors.text.placeholder} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface.background,
  },
  tag: {
    borderRadius: radii.control,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  info: { flex: 1 },
});
