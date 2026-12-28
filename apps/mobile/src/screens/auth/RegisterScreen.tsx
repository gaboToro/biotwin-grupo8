import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, AuthTemplate, Button, Pill } from '../../components';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

// Pantalla base temporal 01B · Crear cuenta (se completará en MOB-04)
export function RegisterScreen({ navigation }: Props) {
  return (
    <AuthTemplate>
      <Pill label="01B · Registro" />
      <AppText variant="h1">Crear cuenta</AppText>
      <AppText variant="body" tone="secondary">
        Aquí se implementará el registro con consentimiento LOPDP en MOB-04.
      </AppText>
      <Button label="Volver a iniciar sesión" variant="secondary" onPress={() => navigation.goBack()} />
    </AuthTemplate>
  );
}
