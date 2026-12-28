import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate } from '../../components';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ExamDetail'>;

// Pantalla base 04B · Examen abierto (detalle de biomarcadores en MOB-05)
export function ExamDetailScreen({ route, navigation }: Props) {
  return (
    <MainTemplate title="Detalle del examen" subtitle={`ID: ${route.params.examId}`}>
      <AppText variant="body" tone="secondary">
        Aquí se mostrarán los biomarcadores extraídos y la vista del documento en MOB-05.
      </AppText>
      <Button label="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </MainTemplate>
  );
}
