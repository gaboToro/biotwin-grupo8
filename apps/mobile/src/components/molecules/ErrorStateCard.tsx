import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { AppText, Button, Icon } from '../atoms';

interface ErrorStateCardProps {
  title?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

// Molécula reutilizable para mostrar fallos de carga con opción de reintentar
export function ErrorStateCard({
  title = 'No pudimos cargar esta información',
  message,
  retryLabel = 'Reintentar',
  onRetry,
}: ErrorStateCardProps) {
  return (
    <View style={styles.card}>
      <Icon name="alert-circle-outline" size={28} color={colors.status.high.text} />
      <AppText variant="bodySemiBold" style={styles.centered}>
        {title}
      </AppText>
      <AppText variant="caption" tone="secondary" style={styles.centered}>
        {message}
      </AppText>
      {onRetry ? (
        <View style={styles.action}>
          <Button label={retryLabel} variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.subtle,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radii.card,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  action: {
    alignSelf: 'stretch',
    marginTop: spacing.xs,
  },
});
