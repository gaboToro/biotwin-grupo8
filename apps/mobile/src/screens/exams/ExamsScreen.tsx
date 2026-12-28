import React from 'react';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, ExamFileRow, MainTemplate } from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Examenes'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Pantalla base 04 · Exámenes (subida Foto/PDF y detalle en MOB-05)
export function ExamsScreen({ navigation }: Props) {
  return (
    <MainTemplate
      title="Exámenes"
      subtitle="Tus documentos médicos"
      onProfilePress={() => navigation.navigate('Profile')}
    >
      <Button
        label="Subir examen (Foto o PDF)"
        icon="cloud-upload-outline"
        onPress={() => navigation.navigate('UploadExam')}
      />
      <AppText variant="caption" tone="muted">
        Toca un examen para ver sus valores (MOB-05).
      </AppText>
      <ExamFileRow
        fileName="Laboratorio_Sangre_14nov.pdf"
        fileType="PDF"
        meta="14 nov 2026"
        onPress={() => navigation.navigate('ExamDetail', { examId: 'exam-2026-11-14' })}
      />
    </MainTemplate>
  );
}
