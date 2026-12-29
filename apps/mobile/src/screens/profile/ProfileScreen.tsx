import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, BrandLogo, Button, Icon, Pill } from '../../components';
import { useAuth } from '../../hooks';
import { RootStackParamList } from '../../navigation/types';
import { colors, spacing } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

// Pantalla base 06A · Perfil (métricas corporales y privacidad completas en MOB-08)
export function ProfileScreen({ navigation }: Props) {
  const { user, logout } = useAuth();

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      {/* Cabecera con flecha para regresar y logo estándar de BioTwin */}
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

      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="h1">Perfil</AppText>
          {user?.email ? (
            <AppText variant="caption" tone="muted">
              {user.email}
            </AppText>
          ) : null}
        </View>

        <Pill label={user?.planTier === 'PLUS' ? 'Plan Plus' : 'Plan Gratuito'} />
        <AppText variant="h3">{user?.fullName ?? 'Paciente'}</AppText>

        <Button
          label="Información personal"
          variant="secondary"
          icon="person-outline"
          onPress={() => navigation.navigate('PersonalInfo')}
        />
        <Button label="Cerrar sesión" variant="destructive" icon="log-out-outline" onPress={logout} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 17,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  heading: {
    gap: spacing.xxs,
  },
});
