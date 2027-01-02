import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Button, ExamUploadTray, Icon, MainTemplate } from '../../components';
import { RootStackParamList } from '../../navigation/types';
import { examsService } from '../../services';
import { colors, radii, sizes, spacing } from '../../theme';
import { UploadExamAsset } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'UploadExam'>;

const ALLOWED_MIMES: Array<UploadExamAsset['mimeType']> = [
  'application/pdf',
  'image/jpeg',
  'image/png',
];

// Pantalla 02 · Subir exámenes en bandeja unificada (fiel a Figma V7 y ADR-08 máx. 5 MB)
export function UploadExamScreen({ navigation }: Props) {
  const [files, setFiles] = useState<UploadExamAsset[]>([]);
  const [uploading, setUploading] = useState(false);

  const appendAsset = (asset: UploadExamAsset) => {
    if (!ALLOWED_MIMES.includes(asset.mimeType)) {
      Alert.alert('Formato no permitido', 'Solo se aceptan archivos PDF, JPG o PNG.');
      return;
    }
    if (asset.sizeBytes > sizes.maxUploadBytes) {
      Alert.alert(
        'Archivo muy grande',
        'Cada archivo debe pesar máximo 5 MB por seguridad (ADR-08).'
      );
      return;
    }
    setFiles((prev) => [...prev, asset]);
  };

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permiso de cámara requerido',
        'Activa el acceso a la cámara para tomar la foto de tu examen.'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;

    const pic = result.assets[0];
    const mime =
      pic.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    appendAsset({
      uri: pic.uri,
      name: pic.fileName ?? `Foto_examen_${Date.now()}.${mime === 'image/png' ? 'png' : 'jpg'}`,
      mimeType: mime,
      sizeBytes: pic.fileSize ?? 840 * 1024,
    });
  };

  const handlePickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;

    const doc = result.assets[0];
    const mime = (doc.mimeType ?? 'application/pdf') as UploadExamAsset['mimeType'];
    appendAsset({
      uri: doc.uri,
      name: doc.name,
      mimeType: mime,
      sizeBytes: doc.size ?? 1024 * 1024,
    });
  };

  const handleUploadAll = async () => {
    if (files.length === 0) return;
    let uploadedCount = 0;
    try {
      setUploading(true);
      const pending = [...files];
      for (const file of pending) {
        await examsService.uploadExam(file);
        uploadedCount += 1;
        // Quita cada archivo apenas termina para evitar duplicados si falla el siguiente
        setFiles((prev) => prev.filter((item) => item.uri !== file.uri));
      }
      Alert.alert(
        'Exámenes subidos',
        `Se guardaron ${uploadedCount} documento(s) correctamente.`,
        [{ text: 'Ver mis exámenes', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      const partialNote =
        uploadedCount > 0
          ? `Se guardaron ${uploadedCount} documento(s). Quedaron pendientes los demás.\n\n`
          : '';
      Alert.alert(
        'No pudimos subir el archivo',
        `${partialNote}${err instanceof Error ? err.message : 'Intenta nuevamente.'}`
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <MainTemplate
      title="Subir exámenes"
      subtitle="Toma una foto clara o carga el PDF de tu laboratorio"
      onBackPress={() => navigation.goBack()}
      onProfilePress={() => navigation.navigate('Profile')}
    >
      {/* Bloque 2 · Zona de carga punteada Foto o PDF */}
      <View style={styles.dropzone}>
        <View style={styles.iconBox}>
          <Icon name="cloud-upload-outline" size={22} color={colors.brand.primary} />
        </View>
        <AppText variant="h3" style={styles.dropTitle}>
          Agrega tus resultados médicos
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.dropSubtitle}>
          Acepta archivos PDF, JPG o PNG (máx. 5 MB)
        </AppText>

        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            onPress={handleTakePhoto}
          >
            <Icon name="camera-outline" size={18} color={colors.brand.primary} />
            <AppText variant="label">Tomar foto</AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            onPress={handlePickDocument}
          >
            <Icon name="document-text-outline" size={18} color={colors.brand.primary} />
            <AppText variant="label">Cargar PDF</AppText>
          </Pressable>
        </View>
      </View>

      {/* Bloque 3 · Bandeja unificada de archivos seleccionados */}
      <ExamUploadTray
        files={files}
        uploading={uploading}
        onRemoveFile={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))}
        onUpload={handleUploadAll}
      />

      {/* Bloque 4 · Acceso directo al historial */}
      <Button
        label="Ver mis exámenes"
        variant="secondary"
        style={styles.secondaryBtn}
        onPress={() => navigation.goBack()}
      />
    </MainTemplate>
  );
}

const styles = StyleSheet.create({
  dropzone: {
    backgroundColor: colors.surface.subtle,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border.dashed,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 18,
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.surface.background,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dropTitle: {
    textAlign: 'center',
  },
  dropSubtitle: {
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    height: 44,
    backgroundColor: colors.surface.background,
    borderWidth: 1,
    borderColor: colors.border.control,
    borderRadius: radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.8 },
  secondaryBtn: {
    borderColor: colors.border.dashed,
    minHeight: sizes.compactButtonHeight,
  },
});
