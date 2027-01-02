import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  AppText,
  BrandLogo,
  Button,
  ErrorStateCard,
  Icon,
  Pill,
  ScreenHeader,
  WeekDaysRow,
} from '../../components';
import { usePedometer } from '../../hooks';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { activityService } from '../../services';
import { colors, radii, sizes, spacing } from '../../theme';
import { PlanActivityResponse } from '../../types';
import { getTodayIsoDate } from '../../utils/bodyMetricsStatus';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { computeStepProgress, formatSteps } from '../../utils/stepProgress';
import { computeUnsyncedSteps } from '../../utils/stepSync';

// Agrupa los envíos del podómetro para no superar el límite de 60 req/min del backend
const STEP_SYNC_DEBOUNCE_MS = 5_000;

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Plan'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Imágenes reales de premios exportadas desde Figma V7 (05 · Plan)
const rewardShoes = require('../../assets/reward-shoes.png');
const rewardBottle = require('../../assets/reward-bottle.png');
const rewardBp = require('../../assets/reward-bp.png');

const REWARD_IMAGES: Record<string, number> = {
  'rew-andar-10': rewardShoes,
  'rew-gota-50': rewardBottle,
  'rew-farmacia-bp': rewardBp,
};

// Pantalla 05 · Plan semanal con podómetro real y premios bloqueados (Figma V7 234:876)
export function PlanScreen({ navigation }: Props) {
  const { status: sensorStatus, liveStepsAdded, requestPermission } = usePedometer();
  const [plan, setPlan] = useState<PlanActivityResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const lastSyncedLiveStepsRef = useRef(0);
  const planRef = useRef<PlanActivityResponse | null>(null);
  const planDateRef = useRef(getTodayIsoDate());

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  const loadPlan = useCallback(() => {
    let active = true;
    setLoadError(null);
    const requestDate = getTodayIsoDate();
    activityService
      .getPlan()
      .then((data) => {
        if (active) {
          if (planDateRef.current !== requestDate) {
            lastSyncedLiveStepsRef.current = liveStepsAdded;
          }
          planDateRef.current = requestDate;
          setPlan(data);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getFriendlyErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [liveStepsAdded]);

  useFocusEffect(loadPlan);

  // Agrupa los pasos nuevos y solo envía el delta pendiente para no duplicar ni saturar el API
  useEffect(() => {
    const unsynced = computeUnsyncedSteps(liveStepsAdded, lastSyncedLiveStepsRef.current);
    if (!planRef.current || unsynced <= 0) return;

    const timer = setTimeout(() => {
      const currentPlan = planRef.current;
      if (!currentPlan) return;
      const todayDate = getTodayIsoDate();
      // Si cambió el día mientras la app seguía abierta, recarga el plan antes de sincronizar
      if (planDateRef.current !== todayDate) {
        loadPlan();
        return;
      }
      const targetLiveSteps = liveStepsAdded;
      const delta = computeUnsyncedSteps(targetLiveSteps, lastSyncedLiveStepsRef.current);
      if (delta <= 0) return;

      activityService
        .syncSteps({
          date: todayDate,
          steps: currentPlan.todaySteps + delta,
          sleepHours: null,
        })
        .then((updated) => {
          lastSyncedLiveStepsRef.current = targetLiveSteps;
          setPlan(updated);
        })
        .catch(() => {
          // Conserva el delta pendiente para reintentar en el próximo lote
        });
    }, STEP_SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [liveStepsAdded, loadPlan, plan]);

  const unsyncedSteps = computeUnsyncedSteps(liveStepsAdded, lastSyncedLiveStepsRef.current);
  const currentSteps = (plan?.todaySteps ?? 0) + unsyncedSteps;
  const progress = computeStepProgress(currentSteps, plan?.dailyGoal ?? 8000);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      {/* Cabecera estándar de pestaña principal: Logo BioTwin + título + Perfil */}
      <View style={styles.brandBar}>
        <BrandLogo />
      </View>
      <View style={styles.headerWrap}>
        <ScreenHeader
          title="Tu plan"
          onProfilePress={() => navigation.navigate('Profile')}
        />
      </View>

      {loadError ? (
        <View style={styles.topPadding}>
          <ErrorStateCard message={loadError} onRetry={loadPlan} />
        </View>
      ) : !plan ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Tarjeta destacada BioTwin Plus */}
          <View style={styles.topPadding}>
            <View style={styles.plusCard}>
              <View style={styles.plusTopRow}>
                <View style={styles.plusCopy}>
                  <AppText variant="captionSemiBold" style={{ color: colors.brand.pillBg }}>
                    BioTwin Plus
                  </AppText>
                  <AppText variant="h1" tone="inverse">
                    2 premios cada semana
                  </AppText>
                  <AppText variant="caption" style={{ color: colors.brand.pillBg }}>
                    En lugar de uno
                  </AppText>
                </View>

                <View style={styles.thumbsCluster}>
                  <Image source={rewardBottle} style={styles.thumbBack} resizeMode="cover" />
                  <Image source={rewardShoes} style={styles.thumbFront} resizeMode="cover" />
                </View>
              </View>

              <View style={styles.plusBottomRow}>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.plusBtn, pressed && styles.pressed]}
                  onPress={() => navigation.navigate('Plus')}
                >
                  <AppText variant="label" style={{ color: colors.brand.primary }}>
                    Quiero 2 premios
                  </AppText>
                </Pressable>
                <AppText variant="bodySemiBold" tone="inverse">
                  $2.99 al mes
                </AppText>
              </View>
            </View>

            {/* Progreso diario de pasos */}
            <View style={styles.stepsBlock}>
              <View style={styles.metricRow}>
                <AppText variant="heroMetric">
                  {progress.reached ? formatSteps(currentSteps) : formatSteps(progress.remaining)}
                </AppText>
                <AppText variant="bodySemiBold" style={styles.metricLabel}>
                  {progress.reached ? 'pasos hoy · ¡meta!' : 'pasos para tu meta de hoy'}
                </AppText>
              </View>

              <AppText variant="caption" tone="secondary">
                {progress.reached
                  ? 'Completaste tu objetivo diario de movimiento.'
                  : `Son unos ${progress.estimatedMinutesLeft} minutos caminando.`}
                {sensorStatus === 'active'
                  ? ' · Sensor activo'
                  : sensorStatus === 'permission_denied'
                    ? ' · Permiso de actividad desactivado'
                    : sensorStatus === 'unavailable'
                      ? ' · Sin sensor físico'
                      : ''}
              </AppText>

              {sensorStatus === 'permission_denied' ? (
                <Pressable accessibilityRole="button" onPress={requestPermission}>
                  <AppText variant="captionSemiBold" style={{ color: colors.brand.primary }}>
                    Activar permiso de podómetro
                  </AppText>
                </Pressable>
              ) : null}

              {/* Regla visual de pasos */}
              <View style={styles.rulerWrap}>
                <View style={styles.track}>
                  <View style={[styles.fillBar, { width: `${progress.progressPct}%` }]} />
                  <View style={[styles.needle, { left: `${progress.progressPct}%` }]} />
                </View>
                <View style={styles.rulerLabels}>
                  <AppText variant="micro" tone="muted">
                    0
                  </AppText>
                  <AppText variant="micro" tone="muted">
                    {`Meta ${formatSteps(plan.dailyGoal)}`}
                  </AppText>
                </View>
              </View>

              <WeekDaysRow days={plan.weekDays} />
            </View>
          </View>

          {/* Banda inferior: premios bloqueados con espacio limpio sobre el menú */}
          <View style={styles.rewardsBand}>
            <View style={styles.rewardsHeader}>
              <AppText variant="h3">Premios por desbloquear</AppText>
              <Pill label={`${plan.completedDaysThisWeek} de ${plan.requiredDaysForReward} días`} />
            </View>

            <AppText variant="caption" tone="secondary">
              {plan.rewardsUnlocked
                ? '¡Ya desbloqueaste tu recompensa de esta semana!'
                : (() => {
                    const daysLeft = Math.max(
                      0,
                      plan.requiredDaysForReward - plan.completedDaysThisWeek
                    );
                    return daysLeft === 1
                      ? 'Cumple un día más y elige tu recompensa.'
                      : `Cumple ${daysLeft} días más y elige tu recompensa.`;
                  })()}
            </AppText>

            <View style={styles.rewardsList}>
              {plan.rewards.map((reward) => (
                <View key={reward.id} style={styles.rewardRow}>
                  <View style={styles.rewardThumbWrap}>
                    <Image
                      source={REWARD_IMAGES[reward.id] ?? rewardShoes}
                      style={styles.rewardThumb}
                      resizeMode="cover"
                    />
                    {reward.locked ? (
                      <View style={styles.lockBadge}>
                        <Icon name="lock-closed" size={12} color={colors.text.inverse} />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.rewardInfo}>
                    <AppText variant="bodySemiBold">{reward.title}</AppText>
                    <AppText variant="caption" tone="muted">
                      {reward.sponsor}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>

            {plan.rewardsUnlocked ? (
              <Button
                label="Elegir mi recompensa"
                style={styles.demoBtn}
                onPress={() => navigation.navigate('GoalReached')}
              />
            ) : null}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  brandBar: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerWrap: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { flexGrow: 1, gap: spacing.lg },
  topPadding: {
    paddingHorizontal: spacing.screenHorizontal,
    gap: spacing.xl,
  },
  plusCard: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  plusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  plusCopy: {
    flex: 1,
    gap: 2,
  },
  thumbsCluster: {
    width: 112,
    height: 82,
    position: 'relative',
  },
  thumbBack: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 66,
    height: 66,
    borderRadius: radii.card,
    borderWidth: 2,
    borderColor: colors.surface.background,
    transform: [{ rotate: '8deg' }],
  },
  thumbFront: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 68,
    height: 68,
    borderRadius: radii.card,
    borderWidth: 2,
    borderColor: colors.surface.background,
    transform: [{ rotate: '-6deg' }],
  },
  plusBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  plusBtn: {
    height: 44,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface.background,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  stepsBlock: {
    gap: spacing.sm,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metricLabel: {
    paddingBottom: 6,
    flex: 1,
  },
  rulerWrap: {
    gap: 6,
    paddingVertical: spacing.xs,
  },
  track: {
    height: 4,
    backgroundColor: colors.border.default,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  fillBar: {
    position: 'absolute',
    left: 0,
    height: 4,
    backgroundColor: colors.brand.primary,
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
  rulerLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rewardsBand: {
    backgroundColor: colors.surface.subtle,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  rewardsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rewardsList: {
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rewardThumbWrap: {
    width: 52,
    height: 52,
    position: 'relative',
  },
  rewardThumb: {
    width: 48,
    height: 48,
    borderRadius: radii.control,
    backgroundColor: colors.surface.background,
  },
  lockBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.text.primary,
    borderWidth: 2,
    borderColor: colors.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardInfo: {
    flex: 1,
    gap: 2,
  },
  demoBtn: {
    marginTop: spacing.xs,
    minHeight: sizes.compactButtonHeight,
  },
});
