// Live attendance, saved online (Stage 3).
//
// What is kept on the server (database.rules.json says who may read and write each part):
//   sessions/<class>/n<k>              "open" or "closed": has the lecturer started attendance for lecture k.
//                                      Only the classroom's lecturer can change it. The lecturer and the
//                                      students who joined can read it.
//   attendance/<class>/n<k>/<account>  one student's check-in for lecture k: present, or pending (waiting for
//                                      the lecturer), a note, and the time. A student can only write their
//                                      own, and only while attendance is open. The lecturer can read everyone's
//                                      and change any of them (approve or reject).
//
// Nobody is saved as absent. A student with no check-in is absent once attendance has ended (records.ts
// statusOf works that out), so reopening attendance lets a latecomer in with nothing to undo.
//
// The server goes first: starting or ending attendance, checking in, approving and rejecting are sent to the
// server, and the phone's own copy only changes when the server said yes. So a phone never shows something the
// server does not have. Then the phones copy what the server has: the screens that need it ask every few
// seconds, everything else every 45 seconds (see sync-engine.ts).
//
// The class code itself is still worked out and checked on the student's phone, from the classroom's secret,
// as in the demo. (A real version would check it on the server.)
//
// Everything here is plain functions that take the backend, so it can be tested without a phone.
import type { AttendanceRecord, BlockedAttempt, Classroom, Lecture, Role, SessionState } from '@/data/types';

import { errorCode, UID_PATTERN, type Backend } from '../backend/firebase';
import { lectureNumber } from './classroom';
import { formatTime } from './dates';
import { describeClassroomError, tidy } from './online-classrooms';
import { findRecord, saveRecord } from './records';

const LECTURE_KEY = /^n([1-9][0-9]{0,4})$/; // lectures are numbered from 1, with no zero in front
const STATUSES = ['present', 'pending', 'absent'] as const;
const MAX_PARALLEL = 4;
const NOTE_MAX = 120;

// A classroom made by an online lecturer (its lecturer is an online account). Demo and MOE classrooms are not:
// their attendance stays on the phone, as before.
export const isOnlineClassroom = (classroom: Pick<Classroom, 'lecturerId'>) => UID_PATTERN.test(classroom.lecturerId);

// Lecture "k3j9x2ab-4" is saved as "n4": a database map with number keys can come back as a list.
export const lectureKeyOf = (lectureId: string) => `n${lectureNumber(lectureId)}`;

export function lectureIdOf(classId: string, key: string) {
  const number = LECTURE_KEY.exec(key)?.[1];
  return number === undefined ? null : `${classId}-${Number(number)}`;
}

// ---- What the server sends back is not trusted ----

// "sessions/<class>": which lectures have attendance open or closed, by lecture id. Odd entries are skipped.
export function sessionsFromServer(classId: string, value: unknown) {
  const sessions: Record<string, SessionState> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return sessions;
  for (const [key, state] of Object.entries(value as Record<string, unknown>)) {
    const id = lectureIdOf(classId, key);
    if (id && (state === 'open' || state === 'closed')) sessions[id] = state;
  }
  return sessions;
}

// "attendance/<class>/n<k>": check-ins by account id. A check-in that was blocked (no status, just a reason) is
// a blocked attempt. Anything that does not look right is skipped.
export function checkInsFromServer(lectureId: string, value: unknown) {
  const records: AttendanceRecord[] = [];
  const blocked: BlockedAttempt[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { records, blocked };
  for (const [uid, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!UID_PATTERN.test(uid) || !raw || typeof raw !== 'object') continue;
    const one = raw as Record<string, unknown>;
    if (typeof one.at !== 'number' || !Number.isFinite(one.at) || one.at <= 0) continue;
    const status = STATUSES.find((s) => s === one.status);
    if (status) {
      const note = tidy(one.note, NOTE_MAX);
      records.push(note ? { studentId: uid, lectureId, status, note } : { studentId: uid, lectureId, status });
    } else {
      const reason = tidy(one.blocked, NOTE_MAX);
      if (reason) blocked.push({ studentId: uid, lectureId, time: formatTime(new Date(one.at)), reason });
    }
  }
  return { records, blocked };
}

// ---- Saying what went wrong in plain words ----

export type AttendanceAction = 'start' | 'end' | 'check-in' | 'review' | 'sync';

export function describeAttendanceError(code: string, action: AttendanceAction) {
  if (code === 'PERMISSION_DENIED') {
    if (action === 'sync') return 'The server refused to share attendance. Tell the app owner: the database rules may need updating.';
    if (action === 'start' || action === 'end') {
      return 'The server did not allow that. Open the classroom page and wait a moment so it is saved online, then try again. If it keeps happening, tell the app owner: the database rules may need updating.';
    }
    return 'The server did not allow that. Tell the app owner: the database rules may need updating.';
  }
  return describeClassroomError(code, 'open');
}

export type Outcome = { ok: true } | { ok: false; message: string };
const fail = (message: string): Outcome => ({ ok: false, message });

// One line that fits the database's limit.
const clip = (text: string, fallback: string) => {
  const line = text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX).trim();
  return line === '' ? fallback : line;
};

// ---- Lecturer: start and end attendance ----

export async function setSessionOnline(backend: Backend, classroom: Classroom, lecture: Lecture, state: SessionState): Promise<Outcome> {
  try {
    await backend.put(`sessions/${classroom.id}/${lectureKeyOf(lecture.id)}`, state);
    return { ok: true };
  } catch (error) {
    return fail(describeAttendanceError(errorCode(error), state === 'open' ? 'start' : 'end'));
  }
}

// ---- Student: send attendance ----

export type CheckInEntry =
  | { kind: 'checked'; status: 'present' | 'pending'; note: string } // the code and location were fine (or need the lecturer)
  | { kind: 'blocked'; reason: string }; // the code was fine but the location was not: the lecturer sees why

// The server said no. Why? Looks at the lecture to say so in plain words.
async function whyRefused(backend: Backend, uid: string, classroom: Classroom, lecture: Lecture) {
  const key = lectureKeyOf(lecture.id);
  try {
    const state = await backend.get(`sessions/${classroom.id}/${key}`);
    if (state === 'closed') return 'Attendance for this class is closed.';
    if (state !== 'open') return 'Your lecturer has not started attendance yet. Wait for the code, then try again.';
    const mine = (await backend.get(`attendance/${classroom.id}/${key}/${uid}`)) as { status?: unknown } | null;
    if (mine?.status === 'present') return 'You are already marked present for this class.';
    if (mine?.status === 'absent') return 'Your lecturer marked you absent for this class. Ask your lecturer.';
  } catch {
    // Could not even look: say the general thing below.
  }
  return 'The server did not allow that. Make sure you joined this classroom, or tell the app owner: the database rules may need updating.';
}

export async function sendCheckInOnline(
  backend: Backend,
  uid: string,
  classroom: Classroom,
  lecture: Lecture,
  entry: CheckInEntry,
  now: () => number = Date.now,
): Promise<Outcome> {
  const at = now();
  const value =
    entry.kind === 'checked'
      ? { status: entry.status, note: clip(entry.note, 'Checked in'), at }
      : { blocked: clip(entry.reason, 'Blocked'), at };
  try {
    await backend.put(`attendance/${classroom.id}/${lectureKeyOf(lecture.id)}/${uid}`, value);
    return { ok: true };
  } catch (error) {
    const code = errorCode(error);
    if (code === 'PERMISSION_DENIED') return fail(await whyRefused(backend, uid, classroom, lecture));
    return fail(describeAttendanceError(code, 'check-in'));
  }
}

// ---- Lecturer: approve or reject a check-in ----

export async function sendReviewOnline(
  backend: Backend,
  classroom: Classroom,
  lecture: Lecture,
  record: AttendanceRecord,
  now: () => number = Date.now,
): Promise<Outcome> {
  const value = { status: record.status, note: clip(record.note ?? '', record.status === 'present' ? 'Approved by lecturer' : 'Rejected by lecturer'), at: now() };
  try {
    await backend.put(`attendance/${classroom.id}/${lectureKeyOf(lecture.id)}/${record.studentId}`, value);
    return { ok: true };
  } catch (error) {
    return fail(describeAttendanceError(errorCode(error), 'review'));
  }
}

// ---- Keeping the phone and the server the same ----

// What the phone keeps that attendance changes.
export type Attendance = {
  records: AttendanceRecord[];
  blocked: BlockedAttempt[];
  sessions: Record<string, SessionState>; // by lecture id
  pulled: Record<string, boolean>; // lectures whose attendance has ended and whose final list this phone already has
};

export const NO_ATTENDANCE: Attendance = { records: [], blocked: [], sessions: {}, pulled: {} };

export type AttendanceInput = {
  uid: string;
  role: Role;
  classrooms: Classroom[]; // this person's online classrooms that the server has
  records: AttendanceRecord[]; // what the phone has now
  pulled: Record<string, boolean>;
  only?: string; // a lecture id: look at that lecture alone (what a screen on that lecture asks for)
};

// One lecture's check-ins as they are on the server. A lecturer gets everyone's, a student only their own.
export type LecturePull = {
  lectureId: string;
  scope: 'all' | 'mine';
  records: AttendanceRecord[];
  blocked: BlockedAttempt[];
};

export type AttendanceResult = {
  sessions: Record<string, SessionState | null>; // by lecture id; null = the server has no attendance for it
  pulls: LecturePull[];
  pulled: string[]; // lectures that have ended and are now fully copied
  unpulled: string[]; // lectures that were open again: look at them again later
  errors: string[]; // codes of what failed (empty = everything worked)
  requests: number;
};

// Asks the server which lectures have attendance open or closed, and fetches the check-ins that may have changed:
//  - lectures with attendance open: always (people are checking in),
//  - lectures that have ended: once (so the phone has the final list), and a student's pending one again each
//    time until the lecturer decides.
export async function syncAttendance(backend: Backend, input: AttendanceInput): Promise<AttendanceResult> {
  const { uid, role, only } = input;
  const result: AttendanceResult = { sessions: {}, pulls: [], pulled: [], unpulled: [], errors: [], requests: 0 };
  const call = <T>(work: Promise<T>) => {
    result.requests++;
    return work;
  };

  async function pull(classroom: Classroom, lecture: Lecture, state: SessionState) {
    try {
      const key = lectureKeyOf(lecture.id);
      let value: unknown;
      if (role === 'lecturer') {
        value = await call(backend.get(`attendance/${classroom.id}/${key}`));
      } else {
        const mine = await call(backend.get(`attendance/${classroom.id}/${key}/${uid}`));
        value = mine ? { [uid]: mine } : null;
      }
      const { records, blocked } = checkInsFromServer(lecture.id, value);
      result.pulls.push({ lectureId: lecture.id, scope: role === 'lecturer' ? 'all' : 'mine', records, blocked });
      if (state === 'closed') result.pulled.push(lecture.id);
    } catch (error) {
      result.errors.push(errorCode(error));
    }
  }

  async function one(classroom: Classroom) {
    const lectures = only ? classroom.lectures.filter((l) => l.id === only) : classroom.lectures;
    if (lectures.length === 0) return;

    let states: Record<string, SessionState>;
    try {
      if (only) {
        const state = await call(backend.get(`sessions/${classroom.id}/${lectureKeyOf(only)}`));
        states = state === 'open' || state === 'closed' ? { [only]: state } : {};
      } else {
        states = sessionsFromServer(classroom.id, await call(backend.get(`sessions/${classroom.id}`)));
      }
    } catch (error) {
      result.errors.push(errorCode(error));
      return;
    }

    const wanted: { lecture: Lecture; state: SessionState }[] = [];
    for (const lecture of lectures) {
      const state = states[lecture.id];
      result.sessions[lecture.id] = state ?? null;
      if (state === 'open') {
        wanted.push({ lecture, state });
        if (input.pulled[lecture.id]) result.unpulled.push(lecture.id);
      } else if (state === 'closed') {
        const waiting = role === 'student' && findRecord(input.records, uid, lecture.id)?.status === 'pending';
        if (!input.pulled[lecture.id] || waiting) wanted.push({ lecture, state });
      }
    }
    for (let i = 0; i < wanted.length; i += MAX_PARALLEL) {
      await Promise.all(wanted.slice(i, i + MAX_PARALLEL).map((w) => pull(classroom, w.lecture, w.state)));
    }
  }

  for (let i = 0; i < input.classrooms.length; i += MAX_PARALLEL) {
    await Promise.all(input.classrooms.slice(i, i + MAX_PARALLEL).map(one));
  }
  return result;
}

const sameRecord = (a: AttendanceRecord | undefined, b: AttendanceRecord | undefined) =>
  a === b || (a !== undefined && b !== undefined && a.status === b.status && a.note === b.note);

const sameBlocked = (a: BlockedAttempt[], b: BlockedAttempt[]) =>
  a.length === b.length && a.every((x) => b.some((y) => y.studentId === x.studentId && y.time === x.time && y.reason === x.reason));

function without<T>(map: Record<string, T>, key: string) {
  const next = { ...map };
  delete next[key];
  return next;
}

// Puts what sync found into what the phone has now. `start` is how the phone was when the question was asked:
// anything that changed on the phone since then (the person checked in, approved someone, started attendance...)
// is left alone, because what came back may be older than that. The next sync deals with it.
// Nothing is replaced when nothing changed, so a sync that finds nothing new does not touch the phone's data.
export function applyAttendance(current: Attendance, start: Attendance, result: AttendanceResult): Attendance {
  let { records, blocked, sessions, pulled } = current;

  for (const [lectureId, state] of Object.entries(result.sessions)) {
    if (current.sessions[lectureId] !== start.sessions[lectureId]) continue;
    if (state === null) {
      if (lectureId in sessions) sessions = without(sessions, lectureId);
    } else if (sessions[lectureId] !== state) {
      sessions = { ...sessions, [lectureId]: state };
    }
  }

  for (const pull of result.pulls) {
    for (const incoming of pull.records) {
      const here = findRecord(records, incoming.studentId, incoming.lectureId);
      const before = findRecord(start.records, incoming.studentId, incoming.lectureId);
      if (!sameRecord(here, before) || sameRecord(here, incoming)) continue; // changed meanwhile, or nothing new
      records = saveRecord(records, incoming);
    }
    if (pull.scope === 'all') {
      const old = blocked.filter((b) => b.lectureId === pull.lectureId);
      if (!sameBlocked(old, pull.blocked)) blocked = [...blocked.filter((b) => b.lectureId !== pull.lectureId), ...pull.blocked];
    }
  }

  for (const id of result.pulled) if (!pulled[id]) pulled = { ...pulled, [id]: true };
  for (const id of result.unpulled) if (pulled[id]) pulled = without(pulled, id);

  if (records === current.records && blocked === current.blocked && sessions === current.sessions && pulled === current.pulled) return current;
  return { records, blocked, sessions, pulled };
}
