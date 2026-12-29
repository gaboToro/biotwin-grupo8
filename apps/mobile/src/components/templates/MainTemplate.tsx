import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme';
import { BrandLogo, Icon } from '../atoms';
import { ScreenHeader } from '../molecules';

interface MainTemplateProps {
  title: string;
  subtitle?: string;
  onBackPress?: () => void;     // Si existe, muestra flecha para regresar en la barra superior
  onProfilePress?: () => void;  // Si existe, muestra el botón circular de perfil
  scrollable?: boolean;
  children: React.ReactNode;
}

// Plantilla principal estándar: barra superior con Volver (opcional) + logo BioTwin, cabecera y contenido
export function MainTemplate({
  title,
  subtitle,
  onBackPress,
  onProfilePress,
  scrollable = true,
  children,
}: MainTemplateProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Barra superior uniforme en toda la app */}
      <View style={styles.brandBar}>
        {onBackPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Regresar"
            hitSlop={10}
            onPress={onBackPress}
          >
            <Icon name="chevron-back" size={22} color={colors.text.primary} />
          </Pressable>
        ) : null}
        <BrandLogo />
      </View>

      <View style={styles.headerWrap}>
        <ScreenHeader title={title} subtitle={subtitle} onProfilePress={onProfilePress} />
      </View>
      {scrollable ? (
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface.background },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerWrap: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
});
