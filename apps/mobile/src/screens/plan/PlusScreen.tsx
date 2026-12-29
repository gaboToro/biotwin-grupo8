import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BrandLogo, Button, Icon } from '../../components';
import { RootStackParamList } from '../../navigation/types';
import { subscriptionService } from '../../services';
import { colors, radii, spacing } from '../../theme';
import { BillingCycle } from '../../types';
import { getBillingCopy } from '../../utils/stepProgress';

type Props = NativeStackScreenProps<RootStackParamList, 'Plus'>;

const BENEFITS = [
  {
    title: 'Dos recompensas por semana',
    detail: 'En lugar de una, al cumplir tus 5 días.',
  },
  {
    title: 'Monitoreo de horas de sueño',
    detail: 'Se suma a tus pasos para afinar tus recomendaciones.',
  },
  {
    title: 'Avisos para un familiar',
    detail: 'Solo si tú lo autorizas.',
  },
  {
    title: 'Sin publicidad',
    detail: 'En ninguna pantalla.',
  },
];

// Pantalla 08 · BioTwin Plus (fiel a Figma V7 200:970)
export function PlusScreen({ navigation }: Props) {
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [submitting, setSubmitting] = useState(false);

  const billing = getBillingCopy(cycle);

  const handleSubscribe = async () => {
    try {
      setSubmitting(true);
      await subscriptionService.upgradePlan(cycle);
      Alert.alert(
        '¡Bienvenido a BioTwin Plus!',
        `Tu suscripción (${billing.priceLabel}) se activó en modo de prueba.`,
        [{ text: 'Entendido', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert(
        'No pudimos activar el plan',
        err instanceof Error ? err.message : 'Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      {/* Cabecera estándar con Volver y logo BioTwin */}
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

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.mainSection}>
          <View style={styles.heading}>
            <AppText variant="h1">BioTwin Plus</AppText>
            <AppText variant="body" tone="secondary">
              Más ayuda para sostener tus hábitos, para ti y quien te cuida.
            </AppText>
          </View>

          {/* Beneficios incluidos */}
          <View style={styles.benefitsList}>
            {BENEFITS.map((item, idx) => (
              <View
                key={item.title}
                style={[styles.benefitRow, idx < BENEFITS.length - 1 && styles.divider]}
              >
                <AppText variant="bodySemiBold">{item.title}</AppText>
                <AppText variant="caption" tone="secondary">
                  {item.detail}
                </AppText>
              </View>
            ))}
          </View>

          {/* Selector de plan Mensual / Anual */}
          <View style={styles.plansGroup}>
            <PlanOption
              selected={cycle === 'MONTHLY'}
              title="Mensual"
              subtitle="Cancela cuando quieras"
              price="$2.99"
              onPress={() => setCycle('MONTHLY')}
            />
            <PlanOption
              selected={cycle === 'YEARLY'}
              title="Anual"
              subtitle="Equivale a $2.08 al mes"
              price="$24.99"
              onPress={() => setCycle('YEARLY')}
            />
          </View>
        </View>

        {/* Banda inferior: Siempre gratis + CTA */}
        <View style={styles.footerBand}>
          <View style={styles.freeNote}>
            <AppText variant="bodySemiBold">Siempre gratis</AppText>
            <AppText variant="caption" tone="secondary">
              Tu gemelo digital, tus exámenes, las alertas y una recompensa por semana.
            </AppText>
          </View>
          <Button label={billing.ctaLabel} loading={submitting} onPress={handleSubscribe} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanOption({
  selected,
  title,
  subtitle,
  price,
  onPress,
}: {
  selected: boolean;
  title: string;
  subtitle: string;
  price: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.planCard, selected && styles.planCardSelected]}
      onPress={onPress}
    >
      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
        {selected ? <View style={styles.radioInner} /> : null}
      </View>
      <View style={styles.planTexts}>
        <AppText variant="bodySemiBold">{title}</AppText>
        <AppText variant="caption" tone="secondary">
          {subtitle}
        </AppText>
      </View>
      <AppText variant="h2">{price}</AppText>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  mainSection: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  heading: {
    gap: spacing.xs,
  },
  benefitsList: {
    gap: 0,
  },
  benefitRow: {
    paddingVertical: 11,
    gap: 2,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  plansGroup: {
    gap: 10,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border.dashed,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface.background,
  },
  planCardSelected: {
    borderWidth: 2,
    borderColor: colors.brand.primary,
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
  radioOuterSelected: {
    borderWidth: 2,
    borderColor: colors.brand.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand.primary,
  },
  planTexts: {
    flex: 1,
    gap: 2,
  },
  footerBand: {
    backgroundColor: colors.surface.subtle,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  freeNote: {
    gap: 2,
  },
});
