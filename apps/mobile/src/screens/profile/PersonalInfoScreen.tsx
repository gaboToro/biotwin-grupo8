import React, { useCallback, useEffect, useState } from 'react';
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
import { AppText, BrandLogo, Button, ErrorStateCard, Icon, TextField } from '../../components';
import { useAuth } from '../../hooks';
import { RootStackParamList } from '../../navigation/types';
import { profileService } from '../../services';
import { colors, sizes, spacing } from '../../theme';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { ProfileFormErrors, validateProfileUpdate } from '../../utils/profileValidation';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInfo'>;

// Pantalla 06B · Información personal (nombre, correo, clave, guardar y eliminar cuenta — Figma V7)
export function PersonalInfoScreen({ navigation }: Props) {
  const { logout } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(() => {
    let active = true;
    setLoadError(null);
    profileService
      .getMe()
      .then((data) => {
        if (active) {
          setFullName(data.user.fullName);
          setEmail(data.user.email);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getFriendlyErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadProfile(), [loadProfile]);

  const handleSave = async () => {
    const nextErrors = validateProfileUpdate({
      fullName,
      email,
      currentPassword,
      newPassword,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSaving(true);
      await profileService.updateMe({
        fullName: fullName.trim(),
        email: email.trim(),
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Cambios guardados', 'Tu información personal fue actualizada correctamente.', [
        { text: 'Listo', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert(
        'No pudimos guardar',
        err instanceof Error ? err.message : 'Intenta nuevamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Esta acción borra permanentemente tu perfil y todos tus exámenes subidos. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar cuenta',
          style: 'destructive',
          onPress: async () => {
            try {
              await profileService.deleteAccount();
              await logout();
            } catch (err) {
              Alert.alert(
                'No pudimos eliminar la cuenta',
                getFriendlyErrorMessage(err)
              );
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Cabecera estándar de pantalla secundaria: Volver + logo BioTwin */}
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Regresar"
            hitSlop={10}
            onPress={() => navigation.goBack()}
          >
            <Icon name="chevron-back" size={22} color={colors.text.primary} />
          </Pressable>
          <BrandLogo />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formSection}>
            <View style={styles.heading}>
              <AppText variant="h1">Información personal</AppText>
              <AppText variant="caption" tone="muted">
                Actualiza tu nombre, correo y contraseña
              </AppText>
            </View>

            {loadError ? (
              <ErrorStateCard message={loadError} onRetry={loadProfile} />
            ) : null}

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

            <View style={styles.passwordHeading}>
              <AppText variant="h3">Cambio de contraseña</AppText>
            </View>

            <TextField
              label="Contraseña actual"
              value={currentPassword}
              onChangeText={(text) => {
                setCurrentPassword(text);
                if (errors.currentPassword) {
                  setErrors((prev) => ({ ...prev, currentPassword: undefined }));
                }
              }}
              placeholder="••••••••••••"
              secureTextEntry={!showCurrent}
              autoCapitalize="none"
              rightActionLabel={showCurrent ? 'Ocultar' : 'Mostrar'}
              onRightActionPress={() => setShowCurrent((prev) => !prev)}
              error={errors.currentPassword}
            />

            <TextField
              label="Nueva contraseña"
              value={newPassword}
              onChangeText={(text) => {
                setNewPassword(text);
                if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: undefined }));
              }}
              placeholder="••••••••••••"
              secureTextEntry={!showNew}
              autoCapitalize="none"
              rightActionLabel={showNew ? 'Ocultar' : 'Mostrar'}
              onRightActionPress={() => setShowNew((prev) => !prev)}
              error={errors.newPassword}
            />

            <Button
              label="Guardar cambios"
              loading={saving}
              style={styles.saveBtn}
              onPress={handleSave}
            />
          </View>

          {/* Banda inferior: únicamente acción destructiva de eliminar cuenta */}
          <View style={styles.dangerBand}>
            <Button
              label="Eliminar cuenta"
              variant="destructive"
              style={styles.deleteBtn}
              onPress={handleDeleteAccount}
            />
            <AppText variant="micro" tone="muted" style={styles.dangerNote}>
              Borra permanentemente tu perfil y exámenes subidos.
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface.background },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  formSection: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.xs,
    gap: 14,
  },
  heading: {
    gap: 2,
    marginBottom: spacing.xs,
  },
  passwordHeading: {
    paddingTop: 6,
  },
  saveBtn: {
    minHeight: sizes.compactButtonHeight,
    marginTop: spacing.xs,
  },
  dangerBand: {
    backgroundColor: colors.surface.subtle,
    borderTopWidth: 1,
    borderTopColor: colors.border.default,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 22,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
    alignItems: 'center',
  },
  deleteBtn: {
    minHeight: sizes.compactButtonHeight,
  },
  dangerNote: {
    textAlign: 'center',
  },
});
