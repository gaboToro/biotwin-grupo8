import { useContext } from 'react';
import { AuthContext, AuthContextValue } from './AuthContext';

// Hook para consumir la sesión del paciente desde cualquier pantalla
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de un <AuthProvider>.');
  }
  return ctx;
}
