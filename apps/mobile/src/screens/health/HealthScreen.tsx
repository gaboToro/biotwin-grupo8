import React, { useEffect, useState } from 'react';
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
  ScreenHeader,
  ZoneBottomSheet,
} from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { twinService } from '../../services';
import { colors, spacing } from '../../theme';
import { BodyZoneSummary, DigitalTwinSummaryResponse } from '../../types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Salud'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla 03 · Salud (Gemelo Digital interactivo y Bottom Sheet de recomendaciones — Figma V7)
export function HealthScreen({ navigation }: Props) {
  const [twin, setTwin] = useState<DigitalTwinSummaryResponse | null>(null);
  const [selectedZone, setSelectedZone] = useState<BodyZoneSummary | null>(null);

  useEffect(() => {
    let active = true;
    twinService.getSummary().then((data) => {
      if (active) setTwin(data);
    });
    return () => {
      active = false;
    };
  }, []);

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
          subtitle={twin?.clinicSourceLabel ?? 'Cargando tus últimos resultados...'}
          onProfilePress={() => navigation.navigate('Profile')}
        />
      </View>

      {/* Silueta anatómica interactiva */}
      <View style={styles.twinArea}>
        {!twin ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
          </View>
        ) : (
          <BodyTwin
            zones={twin.zones}
            selectedZone={selectedZone?.zone ?? null}
            onSelectZone={(zone) => setSelectedZone(zone)}
          />
        )}

        {/* Pie informativo cuando no hay zona seleccionada */}
        {!selectedZone ? (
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
});
