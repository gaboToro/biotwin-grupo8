import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

// Átomo de identidad: isotipo verde clínico con pulso + marca BioTwin (Figma V7)
export function BrandLogo() {
  return (
    <View style={styles.row}>
      <View style={styles.mark}>
        <Icon name="pulse" size={16} color={colors.text.inverse} />
      </View>
      <AppText variant="h3" style={styles.wordmark}>
        BioTwin
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: radii.control,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    lineHeight: 22,
  },
});
