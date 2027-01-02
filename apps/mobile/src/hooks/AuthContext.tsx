import React, { createContext, useCallback, useEffect, useState } from 'react';
import {
  authService,
  isUnauthorizedError,
  profileService,
  setUnauthorizedHandler,
  tokenStorage,
} from '../services';
import { LoginPayload, RegisterPayload, UserSummary } from '../types';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export interface AuthContextValue {
  user: UserSummary | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionError: string | null;
  retryRestoreSession: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

// Proveedor de sesión: restaura el token cifrado desde expo-secure-store al abrir la app
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    setSessionError(null);
    try {
      const token = await tokenStorage.getToken();
      if (token) {
        const profile = await profileService.getMe();
        setUser({
          id: 'session-user',
          fullName: profile.user.fullName,
          email: profile.user.email,
          planTier: profile.user.planTier,
        });
      }
    } catch (error) {
      // Solo borrar el token si el backend confirmó sesión inválida/expirada (401)
      if (isUnauthorizedError(error)) {
        await tokenStorage.clearToken();
        setUser(null);
      } else {
        setSessionError(getFriendlyErrorMessage(error));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSessionError(null);
    });
    restoreSession();
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [restoreSession]);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setSessionError(null);
    setUser(res.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setSessionError(null);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setSessionError(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        sessionError,
        retryRestoreSession: () => {
          void restoreSession();
        },
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
