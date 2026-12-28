import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Interruptor para avanzar todo el frontend sin depender del backend (ADR / MOB-01)
export const API_CONFIG = {
  baseUrl: process.env.EXPO_PUBLIC_CORE_API_URL ?? 'http://localhost:4000/api',
  useMocks: (process.env.EXPO_PUBLIC_USE_MOCKS ?? 'true') !== 'false',
  mockLatencyMs: 320,
} as const;

const TOKEN_KEY = 'biotwin_jwt_token';
let memoryFallbackToken: string | null = null;

// Almacenamiento cifrado del JWT en Keychain (iOS) / Keystore (Android) — Regla ADR-08
export const tokenStorage = {
  async getToken(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return memoryFallbackToken;
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
  },

  async setToken(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      memoryFallbackToken = token;
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },

  async clearToken(): Promise<void> {
    if (Platform.OS === 'web') {
      memoryFallbackToken = null;
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
