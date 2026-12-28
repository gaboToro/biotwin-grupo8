import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate, Pill } from '../../components';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Plus'>;

// Pantalla base 08 · BioTwin Plus (suscripción y beneficios en MOB-07)
export function PlusScreen({ navigation }: Props) {
  return (
    <MainTemplate title="BioTwin Plus" subtitle="Sensores completos y mejores descuentos">
      <Pill label="Plan mensual o anual" />
      <AppText variant="body" tone="secondary">
        Aquí se mostrará la comparación de planes y el flujo de activación en MOB-07.
      </AppText>
      <Button label="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </MainTemplate>
  );
}
