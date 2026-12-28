import React from 'react';
import { Pressable, PressableProps, StyleSheet } from 'react-native';
import { colors, radii, sizes } from '../../theme';
import { Icon } from './Icon';

// Átomo botón de perfil: único estilo estándar (36x36) para la esquina superior derecha
export function ProfileButton(props: Omit<PressableProps, 'children'>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Abrir perfil"
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      {...props}
    >
      <Icon name="person-outline" size={20} color={colors.brand.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: sizes.profileButton,
    height: sizes.profileButton,
    borderRadius: radii.avatar,
    backgroundColor: colors.brand.primarySoft,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
