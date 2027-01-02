import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BiomarkerScaleRow, ErrorStateCard, MainTemplate, Pill } from '../../components';
import { RootStackParamList } from '../../navigation/types';
import { examsService } from '../../services';
import { colors, spacing } from '../../theme';
import { ExamDetail } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { formatSpanishDate } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'ExamDetail'>;

// Pantalla 04B · Detalle del examen abierto con escalas visuales (fiel a Figma V7 200:1136)
export function ExamDetailScreen({ route, navigation }: Props) {
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadExam = useCallback(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    examsService
      .getExamById(route.params.examId)
      .then((detail) => {
        if (active) setExam(detail);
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
  }, [route.params.examId]);

  useEffect(() => loadExam(), [loadExam]);

  const outOfTarget = exam ? exam.biomarkers.filter((b) => !b.inTarget) : [];
  const inTarget = exam ? exam.biomarkers.filter((b) => b.inTarget) : [];

  return (
    <MainTemplate
      title={exam?.fileName ?? 'Examen abierto'}
      subtitle={exam ? `Subido el ${formatSpanishDate(exam.uploadedAt)}` : 'Cargando resultados...'}
      onBackPress={() => navigation.goBack()}
      onProfilePress={() => navigation.navigate('Profile')}
    >
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
        </View>
      ) : loadError || !exam ? (
        <ErrorStateCard
          message={loadError ?? 'No encontramos los detalles de este examen.'}
          onRetry={loadExam}
        />
      ) : (
        <View style={styles.body}>
          <View style={styles.metaRow}>
            <Pill label={`${exam.fileType} · ${exam.biomarkers.length} valores`} />
          </View>

          {outOfTarget.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="h3">
                Fuera de meta
              </AppText>
              {outOfTarget.map((reading) => (
                <BiomarkerScaleRow key={reading.code} reading={reading} />
              ))}
            </View>
          ) : null}

          {inTarget.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="h3">
                En meta
              </AppText>
              {inTarget.map((reading) => (
                <BiomarkerScaleRow key={reading.code} reading={reading} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </MainTemplate>
  );
}

const styles = StyleSheet.create({
  loader: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: spacing.xl,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  section: {
    gap: spacing.md,
  },
});
