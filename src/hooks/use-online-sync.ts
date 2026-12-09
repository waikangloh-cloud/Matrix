// Keeps an online account's classrooms and attendance in step with the server while the app is open: when the
// app opens (or the person signs in), every 45 seconds, when the app comes back to the front, and a moment after
// a lecturer changes a classroom. The work itself is in logic/sync-engine.ts.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { backend } from '@/backend';
import type { AttendanceRecord, BlockedAttempt, Classroom, SessionState, User } from '@/data/types';
import type { Attendance } from '@/logic/online-attendance';
import { isDirty, type Shared } from '@/logic/online-classrooms';
import { IDLE, makeSyncEngine, type SyncStatus } from '@/logic/sync-engine';

const EVERY_MS = 45_000;
const AFTER_CHANGE_MS = 1_500; // a few quick changes go up together

type Options = {
  ready: boolean; // false while the app is still restoring the saved sign-in
  user: User | null;
  classrooms: Classroom[];
  // What the phone has about attendance (check-ins, blocked attempts, attendance sessions, finished lectures already copied).
  records: AttendanceRecord[];
  blocked: BlockedAttempt[];
  sessions: Record<string, SessionState>;
  pulled: Record<string, boolean>;
  apply: (update: (shared: Shared) => Shared) => void; // puts what sync found into the phone's data
  applyAttendance: (update: (attendance: Attendance) => Attendance) => void; // the same for attendance
};

export function useOnlineSync({ ready, user, classrooms, records, blocked, sessions, pulled, apply, applyAttendance }: Options) {
  const [status, setStatus] = useState<SyncStatus>(IDLE);
  const [engine] = useState(() => makeSyncEngine({ backend, apply, applyAttendance, report: setStatus }));

  // This one is first, so the effects below always find the engine up to date.
  useEffect(() => {
    engine.update({ user, classrooms, ready, attendance: { records, blocked, sessions, pulled } });
  }, [engine, user, classrooms, ready, records, blocked, sessions, pulled]);

  const uid = ready && user?.source === 'online' ? user.id : null;

  useEffect(() => {
    if (!uid) return;
    void engine.run();
    const timer = setInterval(() => void engine.run(), EVERY_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void engine.run();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [engine, uid]);

  // The classrooms of a lecturer that the server does not have the latest version of.
  const waiting =
    uid && user?.role === 'lecturer'
      ? classrooms
          .filter((c) => c.lecturerId === uid && isDirty(c))
          .map((c) => `${c.id}:${c.rev}`)
          .join(',')
      : '';
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => void engine.run(), AFTER_CHANGE_MS);
    return () => clearTimeout(timer);
  }, [engine, waiting]);

  const syncNow = useCallback(() => engine.run(), [engine]);
  // Looks at one lecture only (for the screens that show it live).
  const refreshLecture = useCallback((lectureId: string) => engine.refreshLecture(lectureId), [engine]);
  // A message that belongs to somebody who signed in before is not shown to the next person.
  return { status: status.uid === uid ? status : IDLE, syncNow, refreshLecture };
}
