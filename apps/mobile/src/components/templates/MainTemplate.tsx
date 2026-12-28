import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme';
import { ScreenHeader } from '../molecules';

interface MainTemplateProps {
  title: string;
  subtitle?: string;
  onProfilePress?: () => void;
  scrollable?: boolean;
  children: React.ReactNode;
}

// Plantilla principal: cabecera estándar (con botón Perfil opcional) y área de contenido
export function MainTemplate({
  title,
  subtitle,
  onProfilePress,
  scrollable = true,
  children,
}: MainTemplateProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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
  headerWrap: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
});
