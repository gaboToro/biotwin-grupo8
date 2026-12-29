import { useEffect, useState } from 'react';
import { Pedometer } from 'expo-sensors';

export interface PedometerState {
  isAvailable: boolean;
  liveStepsAdded: number;
}

// Hook del sensor podómetro real (expo-sensors) con degradación segura si el dispositivo no tiene sensor
export function usePedometer(): PedometerState {
  const [isAvailable, setIsAvailable] = useState(false);
  const [liveStepsAdded, setLiveStepsAdded] = useState(0);

  useEffect(() => {
    let mounted = true;
    let subscription: { remove: () => void } | null = null;

    async function start() {
      try {
        const available = await Pedometer.isAvailableAsync();
        if (!mounted) return;
        setIsAvailable(available);
        if (!available) return;

        const permission = await Pedometer.requestPermissionsAsync();
        if (!mounted || !permission.granted) return;

        subscription = Pedometer.watchStepCount((result) => {
          if (mounted) setLiveStepsAdded(result.steps);
        });
      } catch {
        if (mounted) setIsAvailable(false);
      }
    }

    start();
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return { isAvailable, liveStepsAdded };
}
