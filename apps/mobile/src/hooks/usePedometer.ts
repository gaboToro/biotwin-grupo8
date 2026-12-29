import { useCallback, useEffect, useState } from 'react';
import { Pedometer } from 'expo-sensors';

export type PedometerStatus = 'checking' | 'active' | 'permission_denied' | 'unavailable';

export interface PedometerState {
  status: PedometerStatus;
  isAvailable: boolean;
  liveStepsAdded: number;
  requestPermission: () => Promise<void>;
}

// Hook del sensor podómetro real (expo-sensors): solo marca "active" cuando el permiso está otorgado
export function usePedometer(): PedometerState {
  const [status, setStatus] = useState<PedometerStatus>('checking');
  const [liveStepsAdded, setLiveStepsAdded] = useState(0);

  const startWatching = useCallback(async () => {
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!available) {
        setStatus('unavailable');
        return null;
      }

      const current = await Pedometer.getPermissionsAsync();
      const permission = current.granted
        ? current
        : await Pedometer.requestPermissionsAsync();

      if (!permission.granted) {
        setStatus('permission_denied');
        return null;
      }

      setStatus('active');
      return Pedometer.watchStepCount((result) => {
        setLiveStepsAdded(result.steps);
      });
    } catch {
      setStatus('unavailable');
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let subscription: { remove: () => void } | null = null;

    startWatching().then((sub) => {
      if (mounted) {
        subscription = sub;
      } else {
        sub?.remove();
      }
    });

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, [startWatching]);

  const requestPermission = useCallback(async () => {
    setStatus('checking');
    await startWatching();
  }, [startWatching]);

  return {
    status,
    isAvailable: status === 'active',
    liveStepsAdded,
    requestPermission,
  };
}
