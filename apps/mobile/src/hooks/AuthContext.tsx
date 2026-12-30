import React, { createContext, useCallback, useEffect, useState } from 'react';
import { authService, isUnauthorizedError, profileService, tokenStorage } from '../services';
import { LoginPayload, RegisterPayload, UserSummary } from '../types';

export interface AuthContextValue {
  user: UserSummary | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

// Proveedor de sesión: restaura el token cifrado desde expo-secure-store al abrir la app
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        const token = await tokenStorage.getToken();
        if (token) {
          const profile = await profileService.getMe();
          if (mounted) {
            setUser({
              id: 'session-user',
              fullName: profile.user.fullName,
              email: profile.user.email,
              planTier: profile.user.planTier,
            });
          }
        }
      } catch (error) {
        // Solo borrar el token si el backend confirmó sesión inválida/expirada (401)
        if (isUnauthorizedError(error)) {
          await tokenStorage.clearToken();
          if (mounted) setUser(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setUser(res.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
