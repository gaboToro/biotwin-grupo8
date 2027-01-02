import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, ErrorStateCard, Icon, WeekDaysRow } from '../../components';
import { RootStackParamList } from '../../navigation/types';
import { activityService, rewardsService } from '../../services';
import { colors, radii, spacing } from '../../theme';
import { PlanActivityResponse } from '../../types';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { formatSteps } from '../../utils/stepProgress';

type Props = NativeStackScreenProps<RootStackParamList, 'GoalReached'>;

// Lluvia abundante de serpentinas y confeti nativo (0 librerías externas, 60 FPS)
const CONFETTI_PIECES = [
  { left: '4%',  delay: 0,   w: 7, h: 24, drift: 18,  rot: -28, color: colors.status.attention.text, round: false },
  { left: '11%', delay: 110, w: 9, h: 9,  drift: -14, rot: 12,  color: colors.brand.pillBg,          round: true },
  { left: '18%', delay: 40,  w: 6, h: 20, drift: 22,  rot: 24,  color: colors.status.attention.bg,   round: false },
  { left: '25%', delay: 190, w: 7, h: 22, drift: -20, rot: -18, color: colors.status.attention.text, round: false },
  { left: '32%', delay: 80,  w: 8, h: 8,  drift: 12,  rot: 35,  color: colors.status.optimal.bg,     round: true },
  { left: '39%', delay: 250, w: 6, h: 26, drift: -16, rot: -22, color: colors.brand.pillBg,          round: false },
  { left: '46%', delay: 20,  w: 7, h: 20, drift: 24,  rot: 16,  color: colors.status.attention.text, round: false },
  { left: '53%', delay: 160, w: 9, h: 9,  drift: -18, rot: -10, color: colors.status.attention.bg,   round: true },
  { left: '60%', delay: 70,  w: 6, h: 24, drift: 14,  rot: 28,  color: colors.brand.pillBg,          round: false },
  { left: '67%', delay: 210, w: 7, h: 22, drift: -22, rot: -30, color: colors.status.attention.text, round: false },
  { left: '74%', delay: 30,  w: 8, h: 8,  drift: 16,  rot: 18,  color: colors.status.optimal.bg,     round: true },
  { left: '81%', delay: 140, w: 6, h: 25, drift: -14, rot: 20,  color: colors.brand.pillBg,          round: false },
  { left: '88%', delay: 90,  w: 7, h: 20, drift: -20, rot: -26, color: colors.status.attention.text, round: false },
  { left: '94%', delay: 240, w: 9, h: 9,  drift: -12, rot: 14,  color: colors.status.attention.bg,   round: true },
] as const;

function CelebrationConfetti() {
  const anims = useRef(CONFETTI_PIECES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const startBurst = () => {
      anims.forEach((a) => a.setValue(0));
      Animated.parallel(
        anims.map((anim, i) =>
          Animated.sequence([
            Animated.delay(CONFETTI_PIECES[i].delay),
            Animated.timing(anim, {
              toValue: 1,
              duration: 2100,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ])
        )
      ).start();
    };
    startBurst();
  }, [anims]);

  return (
    <View style={styles.confettiLayer} pointerEvents="none">
      {CONFETTI_PIECES.map((p, idx) => {
        const translateY = anims[idx].interpolate({
          inputRange: [0, 1],
          outputRange: [-32, 240],
        });
        const translateX = anims[idx].interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, p.drift, -p.drift * 0.6],
        });
        const opacity = anims[idx].interpolate({
          inputRange: [0, 0.1, 0.78, 1],
          outputRange: [0, 1, 0.95, 0],
        });
        const spin = anims[idx].interpolate({
          inputRange: [0, 1],
          outputRange: [`${p.rot}deg`, `${p.rot + (idx % 2 === 0 ? 180 : -180)}deg`],
        });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.piece,
              {
                left: p.left,
                width: p.w,
                height: p.h,
                borderRadius: p.round ? p.w / 2 : 3,
                backgroundColor: p.color,
                opacity,
                transform: [{ translateY }, { translateX }, { rotateZ: spin }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

// Pantalla 07 · Meta cumplida con trofeo animado, confeti, vibración y envío por correo
export function GoalReachedScreen({ navigation }: Props) {
  const [plan, setPlan] = useState<PlanActivityResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>('rew-andar-10');
  const [sending, setSending] = useState(false);

  const trophyScale = useRef(new Animated.Value(0.25)).current;
  const metricScale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    // Doble vibración sutil de logro al abrir la pantalla en dispositivo real
    try {
      Vibration.vibrate([0, 60, 45, 95]);
    } catch {
      // Ignorar si el entorno no soporta vibración
    }

    Animated.parallel([
      Animated.spring(trophyScale, {
        toValue: 1,
        friction: 4,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.spring(metricScale, {
        toValue: 1,
        friction: 5,
        tension: 75,
        useNativeDriver: true,
      }),
    ]).start();
  }, [metricScale, trophyScale]);

  const loadPlan = useCallback(() => {
    let active = true;
    setLoadError(null);
    activityService
      .getPlan()
      .then((data) => {
        if (active) {
          setPlan(data);
          if (data.rewards[0]) setSelectedId(data.rewards[0].id);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getFriendlyErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadPlan(), [loadPlan]);

  const handleRedeem = async () => {
    try {
      setSending(true);
      const res = await rewardsService.redeemReward(selectedId);
      Alert.alert(
        '¡Código enviado!',
        res.message,
        [{ text: 'Listo', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert(
        'No pudimos enviar el código',
        err instanceof Error ? err.message : 'Intenta nuevamente.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Encabezado festivo de gran impacto */}
      <SafeAreaView style={styles.heroBand} edges={['top']}>
        <CelebrationConfetti />

        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar pantalla de meta cumplida"
            hitSlop={8}
            style={({ pressed }) => [styles.closePill, pressed && styles.pressed]}
            onPress={() => navigation.goBack()}
          >
            <Icon name="close" size={16} color={colors.brand.primary} />
            <AppText variant="captionSemiBold" style={{ color: colors.brand.primary }}>
              Cerrar
            </AppText>
          </Pressable>

          <View style={styles.celebrationPill}>
            <AppText variant="badge" style={{ color: colors.brand.primary }}>
              ¡RETO COMPLETADO!
            </AppText>
          </View>
        </View>

        {/* Bloque central de trofeo y logro */}
        <View style={styles.heroMainRow}>
          <Animated.View
            style={[
              styles.trophyBadge,
              { transform: [{ scale: trophyScale }] },
            ]}
          >
            <Icon name="trophy" size={30} color={colors.status.attention.text} />
          </Animated.View>

          <View style={styles.heroTexts}>
            <AppText variant="h1" tone="inverse">
              ¡Meta cumplida!
            </AppText>
            <AppText variant="caption" style={{ color: colors.brand.pillBg }}>
              Ganaste tu recompensa de la semana
            </AppText>
          </View>
        </View>

        <Animated.View
          style={[styles.stepsRow, { transform: [{ scale: metricScale }] }]}
        >
          <AppText variant="heroMetric" tone="inverse">
            {formatSteps(plan?.dailyGoal ?? 8000)}
          </AppText>
          <AppText variant="bodySemiBold" tone="inverse" style={styles.stepsUnit}>
            pasos hoy
          </AppText>
        </Animated.View>

        <View style={styles.rulerWrap}>
          <View style={styles.track}>
            <View style={styles.fillBar} />
            <View style={styles.needle} />
          </View>
          <View style={styles.rulerLabels}>
            <AppText variant="micro" tone="inverse">
              0
            </AppText>
            <AppText variant="micro" tone="inverse">
              {`Meta ${formatSteps(plan?.dailyGoal ?? 8000)} ✓`}
            </AppText>
          </View>
        </View>
      </SafeAreaView>

      {loadError ? (
        <View style={styles.body}>
          <ErrorStateCard message={loadError} onRetry={loadPlan} />
        </View>
      ) : !plan ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.section}>
            <AppText variant="h3">
              {`Completaste ${plan.completedDaysThisWeek} ${
                plan.completedDaysThisWeek === 1 ? 'día' : 'días'
              } esta semana`}
            </AppText>
            <WeekDaysRow days={plan.weekDays} />
          </View>

          <View style={styles.section}>
            <AppText variant="h3">Elige tu recompensa</AppText>
            <View style={styles.radioList}>
              {plan.rewards.map((reward, index) => {
                const selected = selectedId === reward.id;
                return (
                  <Pressable
                    key={reward.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.radioRow,
                      index < plan.rewards.length - 1 && styles.radioDivider,
                    ]}
                    onPress={() => setSelectedId(reward.id)}
                  >
                    <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View style={styles.radioText}>
                      <AppText variant="bodySemiBold">{reward.title}</AppText>
                      <AppText variant="caption" tone="muted">
                        {reward.validityLabel}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.footer}>
            <AppText variant="micro" tone="muted">
              Te enviaremos el código directo a tu correo. La marca solo recibe el código, no tus datos de salud.
            </AppText>
            <Button label="Enviar código a mi correo" loading={sending} onPress={handleRedeem} />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  heroBand: {
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    position: 'relative',
    overflow: 'hidden',
  },
  confettiLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 0,
  },
  piece: {
    position: 'absolute',
    top: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  closePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface.background,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  pressed: { opacity: 0.85 },
  celebrationPill: {
    backgroundColor: colors.brand.pillBg,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    zIndex: 2,
  },
  trophyBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface.background,
    borderWidth: 3,
    borderColor: colors.status.attention.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTexts: {
    flex: 1,
    gap: 2,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    zIndex: 2,
  },
  stepsUnit: {
    paddingBottom: 6,
  },
  rulerWrap: {
    gap: 6,
    zIndex: 2,
  },
  track: {
    height: 4,
    backgroundColor: colors.surface.background,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  fillBar: {
    position: 'absolute',
    left: 0,
    width: '100%',
    height: 4,
    backgroundColor: colors.brand.pillBg,
    borderRadius: 2,
  },
  needle: {
    position: 'absolute',
    right: 0,
    width: 3,
    height: 16,
    borderRadius: 1.5,
    backgroundColor: colors.surface.background,
    top: -6,
  },
  rulerLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: {
    flexGrow: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  radioList: {
    gap: 0,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  radioDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border.dashed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderWidth: 2,
    borderColor: colors.brand.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand.primary,
  },
  radioText: {
    flex: 1,
    gap: 2,
  },
  footer: {
    marginTop: 'auto',
    gap: spacing.md,
  },
});
