import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate } from '../../components';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInfo'>;

// Pantalla base 06B · Información personal (nombre, correo, contraseña y eliminar cuenta en MOB-08)
export function PersonalInfoScreen({ navigation }: Props) {
  return (
    <MainTemplate title="Información personal" subtitle="Actualiza tus datos de acceso">
      <AppText variant="body" tone="secondary">
        En MOB-08 aquí irán los campos de nombre, correo, cambio de contraseña, Guardar cambios y Eliminar cuenta.
      </AppText>
      <Button label="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </MainTemplate>
  );
}
