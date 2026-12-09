// Runs the classroom sync (online-classrooms.ts) and then the attendance sync (online-attendance.ts), and puts
// what they found into the phone's data. No React in here: the app calls run() at the right moments (see
// hooks/use-online-sync.ts) and the tests call it directly with a pretend Firebase.
//
// One sync at a time. If something asks for another while one is running, exactly one more runs
// right after it, so a change made during a sync is never left behind.
// refreshLecture() is the quick one for a screen that is showing one lecture: it only looks at that lecture.
import type { Classroom, User } from '@/data/types';

import { errorCode, type Backend } from '../backend/firebase';
import { findLecture } from './classroom';
import {
  applyAttendance,
  describeAttendanceError,
  isOnlineClassroom,
  NO_ATTENDANCE,
  syncAttendance,
  type Attendance,
} from './online-attendance';
import { applySync, describeClassroomError, syncClassrooms, type Shared } from './online-classrooms';

export type SyncStatus = {
  uid: string | null; // whose sync this is (a status from the person who signed in before is not shown)
  phase: 'idle' | 'syncing' | 'ok' | 'error';
  message: string | null; // what went wrong, in plain words
  at: number | null; // when the last sync that worked finished
};

export const IDLE: SyncStatus = { uid: null, phase: 'idle', message: null, at: null };

// What the engine needs to know about the phone right now.
export type SyncView = {
  user: User | null;
  classrooms: Classroom[]; // all the classrooms on the phone (the engine picks the signed-in person's)
  ready: boolean; // false while the app is still restoring the saved sign-in
  attendance?: Attendance; // check-ins, attendance sessions... on the phone (missing = none)
};

// A lecturer's own classrooms, or the ones a student joined.
export const classroomsOf = (user: Pick<User, 'id' | 'role'>, classrooms: Classroom[]) =>
  classrooms.filter((c) => (user.role === 'lecturer' ? c.lecturerId === user.id : c.studentIds.includes(user.id)));

export type SyncEngineOptions = {
  backend: Backend;
  apply: (update: (shared: Shared) => Shared) => void; // puts changes into the phone's data
  applyAttendance?: (update: (attendance: Attendance) => Attendance) => void; // the same for attendance (missing = no attendance sync)
  report: (status: SyncStatus) => void;
  now?: () => number;
};

export function makeSyncEngine(options: SyncEngineOptions) {
  const { backend, apply, applyAttendance: applyAttendanceTo, report } = options;
  const now = options.now ?? Date.now;
  let view: SyncView = { user: null, classrooms: [], ready: false };
  let last: SyncStatus = IDLE;
  let running: Promise<void> | null = null;
  let again = false;
  const looking = new Set<string>(); // lectures a refreshLecture() is busy with

  const say = (status: SyncStatus) => {
    last = status;
    report(status);
  };

  async function once() {
    const { user, classrooms, ready } = view;
    if (!ready || !user || user.source !== 'online') return;
    const uid = user.id;
    const before = last.uid === uid ? last : null;

    if (backend.uid() !== uid) {
      // The saved sign-in with the server is gone (it was only a sure "no" that signs people out of the app itself).
      say({ uid, phase: 'error', message: describeClassroomError('NOT_SIGNED_IN', 'sync'), at: before?.at ?? null });
      return;
    }
    say({ uid, phase: 'syncing', message: before?.message ?? null, at: before?.at ?? null });

    const mine = classroomsOf(user, classrooms);
    const startRevs = Object.fromEntries(mine.map((c) => [c.id, c.rev]));
    const result = await syncClassrooms(backend, { uid, role: user.role, classrooms: mine });
    if (view.user?.id !== uid) return; // signed out, or somebody else signed in, while we were waiting

    apply((shared) => applySync(shared, startRevs, result, user));

    // Attendance, for the online classrooms the server has (a lecturer's that were just saved, a student's joined ones).
    let attendanceError: string | null = null;
    if (applyAttendanceTo) {
      const adopted = new Map(result.adopted.map((c) => [c.id, c]));
      const known = [...mine.map((c) => adopted.get(c.id) ?? c), ...result.adopted.filter((c) => !mine.some((m) => m.id === c.id))];
      const online = known.filter((c) => isOnlineClassroom(c) && (user.role === 'student' || result.saved[c.id] !== undefined));
      if (online.length > 0) {
        const start = view.attendance ?? NO_ATTENDANCE;
        const found = await syncAttendance(backend, { uid, role: user.role, classrooms: online, records: start.records, pulled: start.pulled });
        if (view.user?.id !== uid) return;
        applyAttendanceTo((current) => applyAttendance(current, start, found));
        if (found.errors.length > 0) attendanceError = describeAttendanceError(found.errors[0], 'sync');
      }
    }

    const failed = result.errors.length > 0 || attendanceError !== null;
    say({
      uid,
      phase: failed ? 'error' : 'ok',
      message: result.errors.length > 0 ? describeClassroomError(result.errors[0], 'sync') : attendanceError,
      at: failed ? (before?.at ?? null) : now(),
    });
  }

  return {
    // Tell the engine what the phone looks like now. Call it after every change.
    update(next: SyncView) {
      view = next;
    },

    // Syncs now. Never rejects. Resolves when this sync (and the one that was asked for meanwhile) is done.
    run(): Promise<void> {
      if (running) {
        again = true;
        return running;
      }
      const promise: Promise<void> = (async () => {
        do {
          again = false;
          try {
            await once();
          } catch (error) {
            const uid = view.user?.id ?? null;
            say({ uid, phase: 'error', message: describeClassroomError(errorCode(error), 'sync'), at: last.uid === uid ? last.at : null });
          }
        } while (again);
      })().finally(() => {
        if (running === promise) running = null;
      });
      running = promise;
      return promise;
    },

    // Looks at one lecture only (its attendance, and who has checked in), for a screen that is showing it. Never
    // rejects and says nothing when it fails: the next look, or the next full sync, tries again.
    async refreshLecture(lectureId: string): Promise<void> {
      const { user, classrooms, ready } = view;
      if (!ready || !user || user.source !== 'online' || !applyAttendanceTo || backend.uid() !== user.id) return;
      const found = findLecture(classroomsOf(user, classrooms), lectureId);
      if (!found || !isOnlineClassroom(found.classroom) || looking.has(lectureId)) return;

      looking.add(lectureId);
      try {
        const start = view.attendance ?? NO_ATTENDANCE;
        const result = await syncAttendance(backend, {
          uid: user.id,
          role: user.role,
          classrooms: [found.classroom],
          records: start.records,
          pulled: start.pulled,
          only: lectureId,
        });
        if (view.user?.id !== user.id) return;
        applyAttendanceTo((current) => applyAttendance(current, start, result));
      } catch {
        // see above
      } finally {
        looking.delete(lectureId);
      }
    },
  };
}

export type SyncEngine = ReturnType<typeof makeSyncEngine>;
