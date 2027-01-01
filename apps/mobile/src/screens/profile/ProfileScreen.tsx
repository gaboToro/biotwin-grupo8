import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BrandLogo, ErrorStateCard, Icon } from '../../components';
import { useAuth } from '../../hooks';
import { RootStackParamList } from '../../navigation/types';
import { profileService } from '../../services';
import { colors, radii, spacing } from '../../theme';
import { HealthStatus, ProfileResponse } from '../../types';
import {
  getBmiStatus,
  getBodyFatStatus,
  getMuscleMassStatus,
  getWeightDeltaLabel,
} from '../../utils/bodyMetricsStatus';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { formatSpanishDate } from '../../utils/formatters';

const statusColorMap: Record<HealthStatus, string> = {
  OPTIMAL: colors.status.optimal.text,
  ATTENTION: colors.status.attention.text,
  HIGH: colors.status.high.text,
};

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

// Pantalla 06A · Perfil con métricas corporales y menú de privacidad (Figma V7 200:733)
export function ProfileScreen({ navigation }: Props) {
  const { logout } = useAuth();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadProfile = useCallback(() => {
    let active = true;
    setLoadError(null);
    profileService
      .getMe()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getFriendlyErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(loadProfile);

  const planLabel = profile?.user.planTier === 'PLUS' ? 'Plan Plus' : 'Plan gratuito';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      {/* Cabecera estándar de pantalla secundaria: Volver + logo BioTwin */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Regresar"
          hitSlop={10}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={22} color={colors.text.primary} />
        </Pressable>
        <BrandLogo />
      </View>

      {loadError ? (
        <View style={styles.errorWrap}>
          <ErrorStateCard message={loadError} onRetry={loadProfile} />
        </View>
      ) : !profile ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Encabezado de paciente */}
          <View style={styles.headerBlock}>
            <AppText variant="h1">{profile.user.fullName}</AppText>
            <AppText variant="caption" tone="muted">
              {`${profile.user.email} · ${planLabel}`}
            </AppText>
          </View>

          {/* Medidas corporales (o estado vacío para usuarios nuevos) */}
          <View style={styles.metricsSection}>
            {profile.metrics ? (
              (() => {
                const m = profile.metrics;
                const fat = getBodyFatStatus(m.bodyFatPct);
                const muscle = getMuscleMassStatus(m.muscleMassPct);
                const bmi = getBmiStatus(m.bmi);
                return (
                  <>
                    <AppText variant="h3">{`Medidas del ${formatSpanishDate(m.measuredAt)}`}</AppText>

                    <MetricRow
                      label="Peso"
                      statusText={getWeightDeltaLabel(m.weightDeltaKg)}
                      statusColor={colors.text.muted}
                      value={`${m.weightKg.toFixed(1)} kg`}
                    />
                    <MetricRow
                      label="Grasa corporal"
                      statusText={`${fat.symbol} ${fat.label}`}
                      statusColor={statusColorMap[fat.status]}
                      value={`${m.bodyFatPct.toFixed(1)} %`}
                    />
                    <MetricRow
                      label="Masa muscular"
                      statusText={`${muscle.symbol} ${muscle.label}`}
                      statusColor={statusColorMap[muscle.status]}
                      value={`${m.muscleMassPct.toFixed(1)} %`}
                    />
                    <MetricRow
                      label="IMC"
                      statusText={`${bmi.symbol} ${bmi.label}`}
                      statusColor={statusColorMap[bmi.status]}
                      value={`${m.bmi.toFixed(1)}`}
                      isLast
                    />
                  </>
                );
              })()
            ) : (
              <View style={styles.emptyMetrics}>
                <AppText variant="bodySemiBold">Aún no tienes medidas registradas</AppText>
                <AppText variant="caption" tone="muted">
                  Cuando registres tu peso y composición corporal, aparecerán aquí.
                </AppText>
              </View>
            )}
          </View>

          {/* Banda inferior: Cuenta y privacidad */}
          <View style={styles.accountBand}>
            <AppText variant="h3" style={styles.accountTitle}>
              Cuenta y privacidad
            </AppText>

            <AccountRow
              title="Información personal"
              subtitle="Nombre, correo y cambio de contraseña"
              onPress={() => navigation.navigate('PersonalInfo')}
            />
            <AccountRow
              title="Sensores del teléfono"
              subtitle="Pasos y movimiento activados"
              onPress={() =>
                Alert.alert(
                  'Sensores del teléfono',
                  'El permiso nativo de actividad física se activa automáticamente en el APK final de Android e iOS.'
                )
              }
            />
            <AccountRow
              title="Tratamiento de tus datos"
              subtitle="Descargar copia y permisos de privacidad"
              onPress={() =>
                Alert.alert(
                  'Privacidad LOPDP',
                  'Tus exámenes médicos se usan de forma privada y nunca se comparten con marcas ni terceros.'
                )
              }
            />

            <Pressable
              accessibilityRole="button"
              style={styles.logoutRow}
              onPress={logout}
            >
              <AppText variant="bodySemiBold" style={{ color: colors.status.high.text }}>
                Cerrar sesión
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function MetricRow({
  label,
  statusText,
  statusColor,
  value,
  isLast,
}: {
  label: string;
  statusText: string;
  statusColor: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.metricRow, !isLast && styles.rowDivider]}>
      <AppText variant="body" style={styles.metricLabel}>
        {label}
      </AppText>
      <AppText variant="captionSemiBold" style={{ color: statusColor }}>
        {statusText}
      </AppText>
      <AppText variant="bodySemiBold" style={styles.metricValue}>
        {value}
      </AppText>
    </View>
  );
}

function AccountRow({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.accountRow, styles.rowDivider, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={styles.accountTexts}>
        <AppText variant="bodySemiBold">{title}</AppText>
        <AppText variant="caption" tone="muted">
          {subtitle}
        </AppText>
      </View>
      <Icon name="chevron-forward" size={20} color={colors.text.placeholder} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorWrap: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xl,
  },
  scrollContent: {
    flexGrow: 1,
    gap: spacing.xl,
  },
  headerBlock: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xs,
    gap: 2,
  },
  metricsSection: {
    paddingHorizontal: spacing.screenHorizontal,
    gap: spacing.xs,
  },
  emptyMetrics: {
    backgroundColor: colors.surface.subtle,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.xxs,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  metricLabel: {
    flex: 1,
  },
  metricValue: {
    width: 78,
    textAlign: 'right',
  },
  accountBand: {
    flex: 1,
    backgroundColor: colors.surface.subtle,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  accountTitle: {
    marginBottom: spacing.sm,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: spacing.md,
  },
  accountTexts: {
    flex: 1,
    gap: 2,
  },
  pressed: { opacity: 0.75 },
  logoutRow: {
    paddingTop: spacing.lg,
    alignSelf: 'flex-start',
  },
});
