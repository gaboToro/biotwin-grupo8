import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, sizes, spacing } from '../../theme';
import { UploadExamAsset } from '../../types';
import { formatFileSize } from '../../utils/formatters';
import { AppText, Button, Icon, Pill } from '../atoms';
import { ExamFileRow } from '../molecules';

interface ExamUploadTrayProps {
  files: UploadExamAsset[];
  uploading: boolean;
  onRemoveFile: (index: number) => void;
  onUpload: () => void;
}

// Organismo bandeja unificada de carga (02 · Subir exámenes — Ley de Miller en Figma V7)
export function ExamUploadTray({ files, uploading, onRemoveFile, onUpload }: ExamUploadTrayProps) {
  const totalBytes = files.reduce((acc, item) => acc + item.sizeBytes, 0);
  const countLabel =
    files.length === 1
      ? `1 listo · ${formatFileSize(totalBytes)}`
      : `${files.length} listos · ${formatFileSize(totalBytes)}`;

  return (
    <View style={styles.card}>
      {/* Cabecera de bandeja */}
      <View style={styles.headerBand}>
        <AppText variant="label">Archivos seleccionados</AppText>
        <Pill label={files.length > 0 ? countLabel : 'Sin archivos'} />
      </View>

      <View style={styles.divider} />

      {/* Lista interna de archivos seleccionados */}
      {files.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppText variant="caption" tone="muted" style={styles.emptyText}>
            Aún no seleccionaste archivos. Usa &quot;Tomar foto&quot; o &quot;Cargar PDF&quot;.
          </AppText>
        </View>
      ) : (
        files.map((item, idx) => {
          const fileType =
            item.mimeType === 'application/pdf'
              ? 'PDF'
              : item.mimeType === 'image/png'
                ? 'PNG'
                : 'JPG';
          const statusNote =
            fileType === 'PDF'
              ? `● Listo para leer · ${formatFileSize(item.sizeBytes)}`
              : `● Imagen lista · ${formatFileSize(item.sizeBytes)}`;
          return (
            <React.Fragment key={`${item.uri}-${idx}`}>
              <ExamFileRow
                fileName={item.name}
                fileType={fileType}
                meta={statusNote}
                onRemove={() => onRemoveFile(idx)}
              />
              {idx < files.length - 1 ? (
                <View style={styles.innerDividerWrap}>
                  <View style={styles.innerDivider} />
                </View>
              ) : null}
            </React.Fragment>
          );
        })
      )}

      <View style={styles.divider} />

      {/* Pie de carga con acción principal y nota de privacidad */}
      <View style={styles.footerBand}>
        <Button
          label="Subir exámenes"
          loading={uploading}
          disabled={files.length === 0}
          style={styles.uploadBtn}
          onPress={onUpload}
        />
        <View style={styles.privacyRow}>
          <Icon name="lock-closed-outline" size={12} color={colors.text.muted} />
          <AppText variant="micro" tone="muted">
            Lectura privada · Puedes borrarlos cuando quieras
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.background,
    borderWidth: 1,
    borderColor: colors.border.control,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  headerBand: {
    backgroundColor: colors.surface.headerBand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.default,
  },
  emptyBox: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
  innerDividerWrap: {
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface.background,
  },
  innerDivider: {
    height: 1,
    backgroundColor: colors.border.light,
  },
  footerBand: {
    backgroundColor: colors.surface.headerBand,
    paddingHorizontal: spacing.lg,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 9,
    alignItems: 'center',
  },
  uploadBtn: {
    minHeight: sizes.compactButtonHeight,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
