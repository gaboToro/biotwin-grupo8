import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate, Pill } from '../../components';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'GoalReached'>;

// Pantalla base 07 · Meta cumplida (diseño festivo y envío por correo en MOB-07)
export function GoalReachedScreen({ navigation }: Props) {
  return (
    <MainTemplate title="¡Meta cumplida!" subtitle="Completaste tu reto semanal">
      <Pill label="Beneficios desbloqueados" />
      <AppText variant="body" tone="secondary">
        En MOB-07 se enviará tu código promocional directamente al correo registrado.
      </AppText>
      <Button label="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </MainTemplate>
  );
}
