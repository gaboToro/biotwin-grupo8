import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { API_CONFIG, profileService, twinService } from './src/services';
import { colors, radii, spacing, typography } from './src/theme';
import { DigitalTwinSummaryResponse, ProfileResponse } from './src/types';

// Pantalla inicial de verificación de arquitectura MOB-01 (Tema V7 + Fuentes + Mocks JSON)
export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [twin, setTwin] = useState<DigitalTwinSummaryResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([profileService.getMe(), twinService.getSummary()]).then(
      ([profData, twinData]) => {
        if (mounted) {
          setProfile(profData);
          setTwin(twinData);
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  if (!fontsLoaded || !profile || !twin) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.container}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              {API_CONFIG.useMocks ? 'Modo Mock Activo (DOC-09)' : 'Conectado a core-api'}
            </Text>
          </View>

          <Text style={styles.title}>BioTwin Mobile</Text>
          <Text style={styles.subtitle}>
            Base MOB-01 lista · Tema Figma V7, tipografías y contratos configurados.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{profile.user.fullName}</Text>
            <Text style={styles.cardMeta}>{profile.user.email}</Text>
            <View style={styles.divider} />
            {twin.zones.map((zone) => (
              <View key={zone.zone} style={styles.zoneRow}>
                <Text style={styles.zoneLabel}>{zone.label}</Text>
                <Text
                  style={[
                    styles.zoneStatus,
                    zone.status === 'OPTIMAL'
                      ? { color: colors.status.optimal.text }
                      : zone.status === 'ATTENTION'
                        ? { color: colors.status.attention.text }
                        : { color: colors.status.high.text },
                  ]}
                >
                  {zone.status === 'OPTIMAL'
                    ? '● Óptimo'
                    : zone.status === 'ATTENTION'
                      ? '▲ Atención'
                      : '◆ Alto'}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface.background,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xxl,
  },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.pillBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    marginBottom: spacing.md,
  },
  pillText: {
    ...typography.micro,
    color: colors.brand.primary,
  },
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.caption,
    color: colors.text.muted,
    marginBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface.background,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border.control,
    padding: spacing.lg,
  },
  cardTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  cardMeta: {
    ...typography.caption,
    color: colors.text.muted,
    marginTop: spacing.xxs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.default,
    marginVertical: spacing.md,
  },
  zoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  zoneLabel: {
    ...typography.bodySemiBold,
    color: colors.text.primary,
  },
  zoneStatus: {
    ...typography.captionSemiBold,
  },
});
