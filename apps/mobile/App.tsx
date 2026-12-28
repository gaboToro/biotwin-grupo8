import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, ExamFileRow, Pill, ScreenHeader, StatusBadge, StatusCard, TextField } from './src/components';
import { colors, spacing } from './src/theme';

// Galería temporal MOB-02: muestra átomos y moléculas para validarlos en Expo Go
export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [email, setEmail] = useState('');

  if (!fontsLoaded) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.content}>
          <ScreenHeader title="Galería MOB-02" subtitle="Átomos y moléculas" onProfilePress={() => {}} />

          <AppText variant="h3">Botones</AppText>
          <Button label="Continuar" />
          <Button label="Cancelar" variant="secondary" />
          <Button label="Eliminar cuenta" variant="destructive" icon="trash-outline" />
          <Button label="Cargando" loading />
          <Button label="Deshabilitado" disabled />

          <AppText variant="h3">Estados y píldoras</AppText>
          <View style={styles.row}>
            <StatusBadge status="OPTIMAL" />
            <StatusBadge status="ATTENTION" />
            <StatusBadge status="HIGH" />
          </View>
          <Pill label="2 listos · 2.0 MB" />

          <AppText variant="h3">Campo de formulario</AppText>
          <TextField label="Correo electrónico" placeholder="correo@ejemplo.com" value={email} onChangeText={setEmail} />
          <TextField label="Contraseña" secureTextEntry error="Mínimo 8 caracteres" />

          <AppText variant="h3">Tarjeta de resultado</AppText>
          <StatusCard title="Glucosa en ayunas" value="114 mg/dL" hint="Meta: de 70 a 99" status="ATTENTION" />

          <AppText variant="h3">Filas de archivo</AppText>
          <View style={styles.box}>
            <ExamFileRow fileName="Laboratorio_Sangre_14nov.pdf" fileType="PDF" meta="1.2 MB" onRemove={() => {}} />
            <ExamFileRow fileName="Foto_control_presion.jpg" fileType="JPG" meta="14 nov 2026" onPress={() => {}} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface.background },
  safeArea: { flex: 1, backgroundColor: colors.surface.background },
  content: { padding: spacing.screenHorizontal, gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { borderWidth: 1, borderColor: colors.border.default, borderRadius: 12, overflow: 'hidden' },
});
