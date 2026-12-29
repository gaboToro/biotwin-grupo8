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
import { AppText, BrandLogo, Icon } from '../../components';
import { useAuth } from '../../hooks';
import { RootStackParamList } from '../../navigation/types';
import { profileService } from '../../services';
import { colors, spacing } from '../../theme';
import { ProfileResponse } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

// Pantalla 06A · Perfil con métricas corporales y menú de privacidad (Figma V7 200:733)
export function ProfileScreen({ navigation }: Props) {
  const { logout } = useAuth();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      profileService.getMe().then((data) => {
        if (active) setProfile(data);
      });
      return () => {
        active = false;
      };
    }, [])
  );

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

      {!profile ? (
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

          {/* Medidas corporales */}
          <View style={styles.metricsSection}>
            <AppText variant="h3">{`Medidas del ${profile.metrics.measuredAt}`}</AppText>

            <MetricRow
              label="Peso"
              statusText={`Bajó ${Math.abs(profile.metrics.weightDeltaKg).toFixed(1)} kg`}
              statusColor={colors.text.muted}
              value={`${profile.metrics.weightKg.toFixed(1)} kg`}
            />
            <MetricRow
              label="Grasa corporal"
              statusText="▲ Límite"
              statusColor={colors.status.attention.text}
              value={`${profile.metrics.bodyFatPct.toFixed(1)} %`}
            />
            <MetricRow
              label="Masa muscular"
              statusText="● Óptimo"
              statusColor={colors.status.optimal.text}
              value={`${profile.metrics.muscleMassPct.toFixed(1)} %`}
            />
            <MetricRow
              label="IMC"
              statusText="▲ Atención"
              statusColor={colors.status.attention.text}
              value={`${profile.metrics.bmi.toFixed(1)}`}
              isLast
            />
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
