import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BrandLogo, Button, TextField } from '../../components';
import { useAuth } from '../../hooks';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing } from '../../theme';
import { LoginErrors, validateLoginForm } from '../../utils/authValidation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// Imagen real exportada desde Figma V7 (01A · Iniciar sesión, paciente)
const heroImage = require('../../assets/login-hero.png');

// Pantalla 01A · Iniciar sesión, paciente (fiel al prototipo Figma V7)
export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('maria.castro@salud.ec');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const nextErrors = validateLoginForm(identifier, password);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSubmitting(true);
      await login({ identifier: identifier.trim(), password });
    } catch (err) {
      Alert.alert(
        'No pudimos iniciar sesión',
        err instanceof Error ? err.message : 'Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Fotografía superior de identidad humana */}
          <Image source={heroImage} style={styles.hero} resizeMode="cover" />

          {/* Formulario principal */}
          <View style={styles.formSection}>
            <View style={styles.headerBlock}>
              <BrandLogo />
              <AppText variant="h1" style={styles.title}>
                Iniciar sesión
              </AppText>
            </View>

            <TextField
              label="Correo o cédula"
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: undefined }));
              }}
              placeholder="maria.castro@salud.ec"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={errors.identifier}
            />

            <TextField
              label="Contraseña"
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

            <View style={styles.actionsBlock}>
              <Button label="Iniciar sesión" loading={submitting} onPress={handleSubmit} />

              <View style={styles.linksRow}>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert(
                      'Face ID / Biometría',
                      'El acceso biométrico estará disponible al compilar la versión nativa de la app.'
                    )
                  }
                >
                  <AppText variant="captionSemiBold" style={{ color: colors.brand.primary }}>
                    Usar Face ID
                  </AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert(
                      'Recuperar contraseña',
                      'Enviaremos un enlace de recuperación al correo registrado cuando conectemos el backend.'
                    )
                  }
                >
                  <AppText variant="captionSemiBold" style={{ color: colors.brand.primary }}>
                    Olvidé mi contraseña
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Banda inferior: acceso directo a registro (01B) */}
          <View style={styles.footerBand}>
            <AppText variant="label">¿Primera vez en BioTwin?</AppText>
            <Button
              label="Crear cuenta"
              variant="secondary"
              style={styles.secondaryBtn}
              onPress={() => navigation.navigate('Register')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  hero: {
    width: '100%',
    height: 204,
  },
  formSection: {
    flex: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 20,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  headerBlock: {
    gap: 14,
  },
  title: {
    letterSpacing: -0.4,
  },
  actionsBlock: {
    gap: spacing.xs,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  footerBand: {
    backgroundColor: colors.surface.subtle,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 10,
  },
  secondaryBtn: {
    borderColor: colors.border.dashed,
  },
});
