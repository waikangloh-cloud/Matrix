import * as Location from 'expo-location';

import { CONFIG, SIMULATED_SPOT } from '@/constants/config';

import type { PositionResult } from './location';

// Asks permission, then reads the phone's GPS (gives up after 15 seconds).
export async function getPosition(): Promise<PositionResult> {
  if (CONFIG.simulateLocation) {
    return { ok: true, reading: { ...SIMULATED_SPOT, accuracy: 10, mocked: false } };
  }
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { ok: false, reason: 'Location permission was not allowed.' };

    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 15_000));
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      timeout,
    ]);
    const { latitude, longitude, accuracy } = position.coords;
    // "mocked" is only reported by Android.
    return { ok: true, reading: { latitude, longitude, accuracy, mocked: position.mocked === true } };
  } catch {
    return { ok: false, reason: 'Could not get your location. Check that GPS is on.' };
  }
}
