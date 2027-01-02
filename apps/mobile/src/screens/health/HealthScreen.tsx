import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  AppText,
  BodyTwin,
  BrandLogo,
  Button,
  ScreenHeader,
  ZoneBottomSheet,
} from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { twinService } from '../../services';
import { colors, spacing } from '../../theme';
import { BodyZoneSummary, DigitalTwinSummaryResponse } from '../../types';
import {
  getHealthTwinErrorMessage,
  resolveHealthTwinViewState,
} from '../../utils/healthTwinState';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Salud'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla 03 · Salud (Gemelo Digital interactivo y Bottom Sheet de recomendaciones — Figma V7)
export function HealthScreen({ navigation }: Props) {
  const [twin, setTwin] = useState<DigitalTwinSummaryResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selectedZone, setSelectedZone] = useState<BodyZoneSummary | null>(null);

  const loadSummary = useCallback(() => {
    let active = true;
    setError(null);
    twinService
      .getSummary()
      .then((data) => {
        if (active) {
          setTwin(data);
          setSelectedZone(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setTwin(null);
          setError(err);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadSummary(), [loadSummary]);

  const viewState = resolveHealthTwinViewState(twin, error);
  const headerSubtitle =
    viewState === 'ready'
      ? twin?.clinicSourceLabel ?? ''
      : viewState === 'empty'
        ? 'Aún no tienes exámenes registrados'
        : viewState === 'error'
          ? 'Resumen temporalmente no disponible'
          : 'Cargando tus últimos resultados...';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      {/* Cabecera estándar de pestaña principal: Logo BioTwin + título + botón Perfil */}
      <View style={styles.brandBar}>
        <BrandLogo />
      </View>
      <View style={styles.headerWrap}>
        <ScreenHeader
          title="Tu gemelo digital"
          subtitle={headerSubtitle}
          onProfilePress={() => navigation.navigate('Profile')}
        />
      </View>

      {/* Silueta anatómica interactiva */}
      <View style={styles.twinArea}>
        {viewState === 'loading' ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
          </View>
        ) : (
          <BodyTwin
            zones={viewState === 'ready' && twin ? twin.zones : []}
            selectedZone={selectedZone?.zone ?? null}
            onSelectZone={(zone) => setSelectedZone(zone)}
          />
        )}

        {/* Pie contextual según estado de datos */}
        {viewState === 'empty' ? (
          <View style={styles.stateCard}>
            <View style={styles.stateText}>
              <AppText variant="bodySemiBold">Aún no tenemos información</AppText>
              <AppText variant="caption" tone="secondary">
                Sube tu primer examen en PDF o foto para ver el estado de tu cuerpo.
              </AppText>
            </View>
            <Button
              label="Subir examen"
              icon="cloud-upload-outline"
              onPress={() => navigation.navigate('UploadExam')}
            />
          </View>
        ) : viewState === 'error' ? (
          <View style={styles.stateCard}>
            <View style={styles.stateText}>
              <AppText variant="bodySemiBold">No pudimos mostrar tus zonas</AppText>
              <AppText variant="caption" tone="secondary">
                {getHealthTwinErrorMessage(error)}
              </AppText>
            </View>
            <View style={styles.stateActions}>
              <View style={styles.actionItem}>
                <Button
                  label="Reintentar"
                  variant="secondary"
                  onPress={loadSummary}
                />
              </View>
              <View style={styles.actionItem}>
                <Button
                  label="Subir examen"
                  onPress={() => navigation.navigate('UploadExam')}
                />
              </View>
            </View>
          </View>
        ) : !selectedZone ? (
          <View style={styles.hintBar}>
            <AppText variant="bodySemiBold">Toca una parte del cuerpo</AppText>
            <AppText variant="caption" tone="secondary">
              Te decimos qué hacer para mejorarla.
            </AppText>
          </View>
        ) : (
          <ZoneBottomSheet
            zone={selectedZone}
            onClose={() => setSelectedZone(null)}
            onScheduleDoctor={() =>
              Alert.alert(
                'Atención médica recomendada',
                'Por tu seguridad, agenda una consulta con tu médico para revisar este resultado.'
              )
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  brandBar: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerWrap: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  twinArea: {
    flex: 1,
    position: 'relative',
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface.subtle,
  },
  hintBar: {
    backgroundColor: colors.surface.background,
    borderTopWidth: 1,
    borderTopColor: colors.border.default,
    paddingHorizontal: spacing.screenHorizontal,
    paddingVertical: spacing.md,
    gap: 2,
  },
  stateCard: {
    backgroundColor: colors.surface.background,
    borderTopWidth: 1,
    borderTopColor: colors.border.default,
    paddingHorizontal: spacing.screenHorizontal,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  stateText: {
    gap: spacing.xs,
  },
  stateActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionItem: {
    flex: 1,
  },
});
