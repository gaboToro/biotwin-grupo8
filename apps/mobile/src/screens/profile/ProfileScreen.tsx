import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate, Pill } from '../../components';
import { useAuth } from '../../hooks';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

// Pantalla base 06A · Perfil (métricas corporales y privacidad en MOB-08)
export function ProfileScreen({ navigation }: Props) {
  const { user, logout } = useAuth();

  return (
    <MainTemplate title="Perfil" subtitle={user?.email}>
      <Pill label={user?.planTier === 'PLUS' ? 'Plan Plus' : 'Plan Gratuito'} />
      <AppText variant="h3">{user?.fullName ?? 'Paciente'}</AppText>
      <Button
        label="Información personal"
        variant="secondary"
        icon="person-outline"
        onPress={() => navigation.navigate('PersonalInfo')}
      />
      <Button label="Cerrar sesión" variant="destructive" icon="log-out-outline" onPress={logout} />
    </MainTemplate>
  );
}
