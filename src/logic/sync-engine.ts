// Runs the classroom sync (online-classrooms.ts) and puts what it found into the phone's data.
// No React in here: the app calls run() at the right moments (see hooks/use-online-sync.ts) and the
// tests call it directly with a pretend Firebase.
//
// One sync at a time. If something asks for another while one is running, exactly one more runs
// right after it, so a change made during a sync is never left behind.
import type { Classroom, User } from '@/data/types';

import { errorCode, type Backend } from '../backend/firebase';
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
};

// A lecturer's own classrooms, or the ones a student joined.
export const classroomsOf = (user: Pick<User, 'id' | 'role'>, classrooms: Classroom[]) =>
  classrooms.filter((c) => (user.role === 'lecturer' ? c.lecturerId === user.id : c.studentIds.includes(user.id)));

export type SyncEngineOptions = {
  backend: Backend;
  apply: (update: (shared: Shared) => Shared) => void; // puts changes into the phone's data
  report: (status: SyncStatus) => void;
  now?: () => number;
};

export function makeSyncEngine(options: SyncEngineOptions) {
  const { backend, apply, report } = options;
  const now = options.now ?? Date.now;
  let view: SyncView = { user: null, classrooms: [], ready: false };
  let last: SyncStatus = IDLE;
  let running: Promise<void> | null = null;
  let again = false;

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
    const failed = result.errors.length > 0;
    say({
      uid,
      phase: failed ? 'error' : 'ok',
      message: failed ? describeClassroomError(result.errors[0], 'sync') : null,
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
  };
}

export type SyncEngine = ReturnType<typeof makeSyncEngine>;
