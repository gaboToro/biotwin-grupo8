import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, ErrorStateCard, ExamFileRow, MainTemplate, Pill } from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { examsService } from '../../services';
import { colors, radii, spacing } from '../../theme';
import { ExamListItem } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { formatSpanishDate } from '../../utils/formatters';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Examenes'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla 04A · Lista de exámenes subidos con fecha de subida y opción de eliminar
export function ExamsScreen({ navigation }: Props) {
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadExams = useCallback(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    examsService
      .listExams()
      .then((items) => {
        if (active) setExams(items);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getFriendlyErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(loadExams);

  const handleConfirmDelete = (exam: ExamListItem) => {
    Alert.alert(
      'Eliminar examen',
      `¿Seguro que deseas eliminar "${exam.fileName}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await examsService.deleteExam(exam.id);
              setExams((prev) => prev.filter((item) => item.id !== exam.id));
            } catch (err) {
              Alert.alert(
                'No pudimos eliminar el examen',
                err instanceof Error ? err.message : 'Intenta nuevamente.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <MainTemplate
      title="Exámenes"
      subtitle="Tus documentos médicos y fechas de subida"
      onProfilePress={() => navigation.navigate('Profile')}
    >
      <Button
        label="Subir nuevo examen (Foto o PDF)"
        icon="cloud-upload-outline"
        onPress={() => navigation.navigate('UploadExam')}
      />

      <View style={styles.sectionHeader}>
        <AppText variant="h3">Historial subido</AppText>
        <Pill label={`${exams.length} archivo${exams.length === 1 ? '' : 's'}`} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand.primary} />
        </View>
      ) : loadError ? (
        <ErrorStateCard message={loadError} onRetry={loadExams} />
      ) : exams.length === 0 ? (
        <View style={styles.emptyCard}>
          <AppText variant="bodySemiBold">Aún no has subido exámenes</AppText>
          <AppText variant="caption" tone="muted" style={styles.emptySub}>
            Sube una foto o PDF para consultar tus resultados aquí.
          </AppText>
        </View>
      ) : (
        <View style={styles.listCard}>
          {exams.map((exam, index) => {
            const alertLabel =
              exam.outOfTargetCount > 0
                ? `${exam.outOfTargetCount} fuera de meta`
                : 'Todo en meta';
            return (
              <React.Fragment key={exam.id}>
                <ExamFileRow
                  fileName={exam.fileName}
                  fileType={exam.fileType}
                  meta={`Subido el ${formatSpanishDate(exam.uploadedAt)} · ${alertLabel}`}
                  removeIcon="trash-outline"
                  onRemove={() => handleConfirmDelete(exam)}
                  onPress={() => navigation.navigate('ExamDetail', { examId: exam.id })}
                />
                {index < exams.length - 1 ? (
                  <View style={styles.dividerWrap}>
                    <View style={styles.divider} />
                  </View>
                ) : null}
              </React.Fragment>
            );
          })}
        </View>
      )}
    </MainTemplate>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  center: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: colors.surface.subtle,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radii.card,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptySub: {
    textAlign: 'center',
  },
  listCard: {
    backgroundColor: colors.surface.background,
    borderWidth: 1,
    borderColor: colors.border.control,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  dividerWrap: {
    paddingHorizontal: spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.light,
  },
});
