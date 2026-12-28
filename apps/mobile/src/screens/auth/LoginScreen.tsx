import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, AuthTemplate, Button, Pill } from '../../components';
import { useAuth } from '../../hooks';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// Pantalla base temporal 01A · Iniciar sesión (se completará en MOB-04)
export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();

  return (
    <AuthTemplate>
      <Pill label="BioTwin · Acceso Paciente" />
      <AppText variant="h1">Iniciar sesión</AppText>
      <AppText variant="body" tone="secondary">
        Pantalla base lista para conectar el formulario en MOB-04.
      </AppText>
      <Button
        label="Entrar (sesión de prueba)"
        onPress={() => login({ identifier: 'maria.castro@salud.ec', password: 'demo' })}
      />
      <Button
        label="¿Primera vez en BioTwin? Crear cuenta"
        variant="secondary"
        onPress={() => navigation.navigate('Register')}
      />
    </AuthTemplate>
  );
}
