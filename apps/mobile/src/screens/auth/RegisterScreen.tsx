import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BrandLogo, Button, Icon, TextField } from '../../components';
import { useAuth } from '../../hooks';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing } from '../../theme';
import { RegisterErrors, validateRegisterForm } from '../../utils/authValidation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

// Pantalla 01B · Crear cuenta, paciente con consentimiento LOPDP (fiel a Figma V7)
export function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [lopdpAccepted, setLopdpAccepted] = useState(true);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const nextErrors = validateRegisterForm({
      fullName,
      nationalId,
      email,
      password,
      lopdpAccepted,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSubmitting(true);
      await register({
        fullName: fullName.trim(),
        nationalId: nationalId.trim(),
        email: email.trim(),
        password,
        lopdpAccepted,
      });
    } catch (err) {
      Alert.alert(
        'No pudimos crear tu cuenta',
        err instanceof Error ? err.message : 'Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Cabecera con flecha volver e isotipo BioTwin */}
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver a iniciar sesión"
              hitSlop={10}
              onPress={() => navigation.goBack()}
            >
              <Icon name="chevron-back" size={22} color={colors.text.primary} />
            </Pressable>
            <BrandLogo />
          </View>

          {/* Encabezado y formulario */}
          <View style={styles.formSection}>
            <View style={styles.headingBlock}>
              <AppText variant="h1">Crear cuenta</AppText>
              <AppText variant="caption" tone="secondary">
                Guarda tus exámenes y recibe recomendaciones claras.
              </AppText>
            </View>

            <View style={styles.fields}>
              <TextField
                label="Nombre completo"
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
                placeholder="María Castro"
                autoCapitalize="words"
                error={errors.fullName}
              />

              <TextField
                label="Cédula de identidad"
                value={nationalId}
                onChangeText={(text) => {
                  setNationalId(text.replace(/\D/g, ''));
                  if (errors.nationalId) setErrors((prev) => ({ ...prev, nationalId: undefined }));
                }}
                placeholder="1724589103"
                keyboardType="number-pad"
                maxLength={10}
                error={errors.nationalId}
              />

              <TextField
                label="Correo electrónico"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="maria.castro@salud.ec"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                error={errors.email}
              />

              <TextField
                label="Crear contraseña"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="••••••••••••"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                rightActionLabel={showPassword ? 'Ocultar' : 'Mostrar'}
                onRightActionPress={() => setShowPassword((prev) => !prev)}
                error={errors.password}
              />
            </View>

            {/* Casilla obligatoria de consentimiento LOPDP */}
            <View style={styles.consentBlock}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: lopdpAccepted }}
                style={styles.consentRow}
                onPress={() => {
                  setLopdpAccepted((prev) => !prev);
                  if (errors.lopdpAccepted) {
                    setErrors((prev) => ({ ...prev, lopdpAccepted: undefined }));
                  }
                }}
              >
                <View style={[styles.checkbox, lopdpAccepted && styles.checkboxChecked]}>
                  {lopdpAccepted ? (
                    <Icon name="checkmark" size={14} color={colors.text.inverse} />
                  ) : null}
                </View>
                <AppText variant="caption" tone="secondary" style={styles.consentText}>
                  Acepto el uso privado de mis datos de salud (LOPDP).
                </AppText>
              </Pressable>
              {errors.lopdpAccepted ? (
                <AppText variant="caption" style={{ color: colors.status.high.text }}>
                  {errors.lopdpAccepted}
                </AppText>
              ) : null}
            </View>

            <Button label="Crear mi cuenta" loading={submitting} onPress={handleSubmit} />
          </View>

          {/* Banda inferior: volver a inicio de sesión (01A) */}
          <View style={styles.footerBand}>
            <AppText variant="bodySemiBold">¿Ya tienes una cuenta?</AppText>
            <Button
              label="Iniciar sesión"
              variant="secondary"
              style={styles.secondaryBtn}
              onPress={() => navigation.goBack()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 17,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  formSection: {
    flex: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  headingBlock: {
    gap: spacing.xs,
  },
  fields: {
    gap: 14,
  },
  consentBlock: {
    gap: spacing.xs,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.border.dashed,
    backgroundColor: colors.surface.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  consentText: {
    flex: 1,
  },
  footerBand: {
    backgroundColor: colors.surface.subtle,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.lg,
    paddingBottom: 28,
    gap: 10,
  },
  secondaryBtn: {
    borderColor: colors.border.dashed,
  },
});
