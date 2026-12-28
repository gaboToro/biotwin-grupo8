import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../theme';
import { AppText, ProfileButton } from '../atoms';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onProfilePress?: () => void; // Si existe, muestra el botón de perfil arriba a la derecha
}

// Molécula cabecera de pantalla: título a la izquierda y perfil a la derecha
export function ScreenHeader({ title, subtitle, onProfilePress }: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.texts}>
        <AppText variant="h1" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {onProfilePress ? <ProfileButton onPress={onProfilePress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  texts: { flex: 1, gap: spacing.xxs },
});
