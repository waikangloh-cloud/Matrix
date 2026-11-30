// The attendance rules.
import type { AttendanceStatus, Coordinates, SessionState } from '@/data/types';

import { checkLocation, type PositionResult } from './location';

// Rule 1: may this student send attendance at all? Returns the reason if not.
export function whyCannotCheckIn(status: AttendanceStatus | undefined, session: SessionState | undefined) {
  if (status === 'present') return 'You are already marked present for this class.';
  if (status === 'mc') return 'You sent an MC for this class, so you do not need to check in.';
  if (session === 'closed') return 'Attendance for this class is closed.';
  return null;
}

export type CheckInResult =
  | { accepted: true; status: 'present' | 'pending'; message: string }
  | { accepted: false; message: string };

// Rule 2: the code was correct. Now what does the phone's location say?
export function judgeCheckIn(hall: Coordinates | null, position: PositionResult, radius: number): CheckInResult {
  const pending = (message: string): CheckInResult => ({ accepted: true, status: 'pending', message });

  if (!position.ok) return pending(position.reason);
  if (position.reading.mocked) return { accepted: false, message: 'A fake GPS location was detected.' };
  if (!hall) return pending('The lecture hall location has not been set.');

  const { result, distance } = checkLocation(hall, position.reading, radius);
  if (result === 'outside') {
    return { accepted: false, message: `Invalid location: about ${distance} m from the lecture hall.` };
  }
  if (result === 'unsure') return pending('GPS is not accurate enough to confirm you are in the hall.');
  return { accepted: true, status: 'present', message: 'Code and location verified.' };
}
