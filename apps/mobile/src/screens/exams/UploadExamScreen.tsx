import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, MainTemplate } from '../../components';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'UploadExam'>;

// Pantalla base 02 · Subir exámenes (bandeja unificada en MOB-05)
export function UploadExamScreen({ navigation }: Props) {
  return (
    <MainTemplate title="Subir exámenes" subtitle="Foto JPG/PNG o PDF (máx. 5 MB)">
      <AppText variant="body" tone="secondary">
        En MOB-05 se integrará el selector de cámara, galería y PDF en una sola bandeja.
      </AppText>
      <Button label="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </MainTemplate>
  );
}
