import type { Coordinates } from '@/data/types';

export type Reading = Coordinates & { accuracy: number | null; mocked: boolean };

export type PositionResult = { ok: true; reading: Reading } | { ok: false; reason: string };

// Distance between two points on Earth in metres (haversine formula).
export function distanceMeters(a: Coordinates, b: Coordinates) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

// GPS is not exact. "accuracy" is how many metres the reading may be wrong by.
export function checkLocation(hall: Coordinates, reading: Reading, radius: number) {
  const distance = Math.round(distanceMeters(hall, reading));
  const accuracy = reading.accuracy ?? radius * 2; // unknown accuracy cannot confirm

  if (distance - accuracy > radius) return { result: 'outside' as const, distance };
  if (distance <= radius && accuracy <= radius) return { result: 'inside' as const, distance };
  return { result: 'unsure' as const, distance };
}
