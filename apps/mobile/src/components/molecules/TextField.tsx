import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import { AppText } from '../atoms';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string; // Mensaje de error bajo el campo
  rightActionLabel?: string; // Acción inline opcional (ej. "Mostrar" / "Ocultar")
  onRightActionPress?: () => void;
}

// Molécula campo de formulario: etiqueta + input de 48 px + acción inline opcional + error
export function TextField({
  label,
  error,
  rightActionLabel,
  onRightActionPress,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? colors.status.high.text
    : focused
      ? colors.brand.primary
      : colors.border.dashed;

  return (
    <View style={styles.wrapper}>
      <AppText variant="captionSemiBold" tone="secondary">
        {label}
      </AppText>
      <View style={[styles.box, { borderColor }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.text.placeholder}
          style={[styles.input, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {rightActionLabel && onRightActionPress ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={onRightActionPress}
            style={styles.actionBtn}
          >
            <AppText variant="captionSemiBold" style={{ color: colors.brand.primary }}>
              {rightActionLabel}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" style={{ color: colors.status.high.text }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: sizes.inputHeight,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    backgroundColor: colors.surface.background,
    gap: spacing.md,
  },
  input: {
    ...typography.body,
    flex: 1,
    height: '100%',
    color: colors.text.primary,
  },
  actionBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
