import React, { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import { AppText } from '../atoms';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string; // Mensaje de error bajo el campo
}

// Molécula campo de formulario: etiqueta + input de 48 px + mensaje de error
export function TextField({ label, error, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? colors.status.high.text
    : focused
      ? colors.brand.primary
      : colors.border.control;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.text.placeholder}
        style={[styles.input, { borderColor }, style]}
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
      {error ? (
        <AppText variant="caption" style={{ color: colors.status.high.text }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  input: {
    ...typography.body,
    height: sizes.inputHeight,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    color: colors.text.primary,
    backgroundColor: colors.surface.background,
  },
});
