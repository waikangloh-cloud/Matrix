import { CONFIG, SIMULATED_SPOT } from '@/constants/config';

import type { PositionResult } from './location';

const failed = (reason: string): PositionResult => ({ ok: false, reason });
const NO_POSITION = 'Could not get your location. Check that location is on.';

// Web version: asks the browser for a NEW reading every time (maximumAge: 0).
// An old, saved reading would let a student check in after leaving the hall.
export function getPosition(): Promise<PositionResult> {
  if (CONFIG.simulateLocation) {
    return Promise.resolve({ ok: true, reading: { ...SIMULATED_SPOT, accuracy: 10, mocked: false } });
  }
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(failed('This browser cannot read your location.'));
      return;
    }
    // Also gives up if the "Allow location?" question is never answered.
    const giveUp = setTimeout(() => resolve(failed(NO_POSITION)), 30_000);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(giveUp);
        const { latitude, longitude, accuracy } = coords;
        // A browser cannot tell whether the GPS is fake.
        resolve({ ok: true, reading: { latitude, longitude, accuracy, mocked: false } });
      },
      (error) => {
        clearTimeout(giveUp);
        const denied = error.code === error.PERMISSION_DENIED;
        resolve(failed(denied ? 'Location permission was not allowed.' : NO_POSITION));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 },
    );
  });
}
