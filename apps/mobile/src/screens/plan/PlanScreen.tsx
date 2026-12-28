import React from 'react';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate, StatusCard } from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Plan'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla base 05 · Plan y actividad física (podómetro y recompensas en MOB-07)
export function PlanScreen({ navigation }: Props) {
  return (
    <MainTemplate
      title="Plan"
      subtitle="Meta diaria de actividad física"
      onProfilePress={() => navigation.navigate('Profile')}
    >
      <StatusCard title="Pasos de hoy" value="7,420 / 8,000" hint="Te faltan 580 pasos" status="ATTENTION" />
      <AppText variant="body" tone="secondary">
        En MOB-07 se conectará el sensor de pasos y la lista de beneficios bloqueados.
      </AppText>
      <Button label="Ver meta cumplida (07)" variant="secondary" onPress={() => navigation.navigate('GoalReached')} />
      <Button label="Conocer BioTwin Plus (08)" onPress={() => navigation.navigate('Plus')} />
    </MainTemplate>
  );
}
