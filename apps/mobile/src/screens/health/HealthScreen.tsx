import React from 'react';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, MainTemplate, StatusCard } from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Salud'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla base 03 · Salud (Gemelo digital interactivo en MOB-06)
export function HealthScreen({ navigation }: Props) {
  return (
    <MainTemplate
      title="Salud"
      subtitle="Resumen de tu gemelo digital"
      onProfilePress={() => navigation.navigate('Profile')}
    >
      <AppText variant="body" tone="secondary">
        En MOB-06 aquí irá la silueta anatómica interactiva y recomendaciones por zona.
      </AppText>
      <StatusCard title="Corazón" value="118/76 mmHg" hint="Meta: menos de 120/80" status="OPTIMAL" />
      <StatusCard title="Metabolismo" value="114 mg/dL" hint="Meta: de 70 a 99" status="ATTENTION" />
    </MainTemplate>
  );
}
