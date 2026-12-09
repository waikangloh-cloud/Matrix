// Classrooms saved online, so every phone sees the same classrooms (Stage 2).
//
// What is kept on the server (database.rules.json says who may read and write each part):
//   classrooms/<id>          the classroom: subject, class, colour, lecturer, secret, hall, lectures.
//                            Only its lecturer can change it. Anyone signed in who knows the id can read it
//                            (the id inside the link is what lets a student see the classroom before joining).
//   members/<id>/<account>   one student who joined: name, matric no., class. Only that student can add
//                            themselves, and only the classroom's lecturer can read the whole list.
//   userClasses/<account>/<id>  "lecturer" or "student": which classrooms one person has. Only that person.
//
// The lecturer's phone is the only writer of a classroom, so there is nothing to argue about: each change
// goes up by one (rev), and a phone that sees a bigger rev on the server takes it, a phone that sees a
// smaller one sends its own. Changes are saved on the phone first and sent when there is a connection.
//
// Everything here is plain functions that take the backend, so it can be tested without a phone.
import type { Classroom, Lecture, Role, User } from '@/data/types';

import { errorCode, UID_PATTERN, type Backend } from '../backend/firebase';
import { highestNumber, lectureNumber, MAX_LECTURES } from './classroom';
import { byTime, isDateKey, isTime } from './dates';
import { cleanIdNumber, emailFor } from './online-account';
import { ID_NUMBER_PATTERN } from './people';

export const CLASS_ID_PATTERN = /^[a-z0-9-]{3,24}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const SECRET_PATTERN = /^[a-zA-Z0-9]{6,32}$/;
// Lectures are saved under "n4", not "4": a database map with number keys can come back as a list.
const LECTURE_KEY = /^n([0-9]{1,5})$/;
const MAX_PARALLEL = 4;

// ---- What a classroom looks like on the server ----

type ServerLecture = { date: string; start: string; end: string; venue: string };
export type ServerClassroom = {
  subject: string;
  className: string;
  color: string;
  lecturerId: string;
  lecturerName: string;
  secret: string;
  rev: number;
  seq?: number; // only when lectures were removed: the highest lecture number ever used
  hall?: { latitude: number; longitude: number };
  lectures?: Record<string, ServerLecture>;
};

export function classroomToServer(classroom: Classroom): ServerClassroom {
  const out: ServerClassroom = {
    subject: classroom.subject,
    className: classroom.className,
    color: classroom.color,
    lecturerId: classroom.lecturerId,
    lecturerName: classroom.lecturerName,
    secret: classroom.secret,
    rev: classroom.rev,
  };
  // Without a removed lecture, "highest number used" is just the highest number there, so there is nothing to say.
  if (classroom.seq !== undefined && classroom.seq > highestNumber(classroom.lectures)) out.seq = classroom.seq;
  if (classroom.hall) out.hall = { latitude: classroom.hall.latitude, longitude: classroom.hall.longitude };
  if (classroom.lectures.length > 0) {
    out.lectures = {};
    for (const l of classroom.lectures) {
      out.lectures[`n${lectureNumber(l.id)}`] = { date: l.date, start: l.start, end: l.end, venue: l.venue };
    }
  }
  return out;
}

// One line of tidy text, or null if it is not text, is empty or is too long.
export function tidy(value: unknown, max: number) {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return text !== '' && text.length <= max ? text : null;
}

const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

// What the server sends back is not trusted: a classroom that does not look right is dropped (null), and
// one damaged lecture is skipped instead of hiding the whole classroom.
export function classroomFromServer(id: string, value: unknown): Classroom | null {
  if (!CLASS_ID_PATTERN.test(id) || !value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const subject = tidy(v.subject, 60);
  const className = tidy(v.className, 20);
  const lecturerName = tidy(v.lecturerName, 60);
  if (!subject || !className || !lecturerName) return null;
  if (typeof v.color !== 'string' || !COLOR_PATTERN.test(v.color)) return null;
  if (typeof v.lecturerId !== 'string' || !UID_PATTERN.test(v.lecturerId)) return null;
  if (typeof v.secret !== 'string' || !SECRET_PATTERN.test(v.secret)) return null;
  if (typeof v.rev !== 'number' || !Number.isInteger(v.rev) || v.rev < 0 || v.rev > 1_000_000) return null;

  let hall: Classroom['hall'] = null;
  if (v.hall && typeof v.hall === 'object') {
    const { latitude, longitude } = v.hall as Record<string, unknown>;
    if (isCoordinate(latitude, 90) && isCoordinate(longitude, 180)) hall = { latitude, longitude };
  }

  const lectures: Lecture[] = [];
  if (v.lectures && typeof v.lectures === 'object' && !Array.isArray(v.lectures)) {
    for (const [key, raw] of Object.entries(v.lectures as Record<string, unknown>)) {
      const number = LECTURE_KEY.exec(key)?.[1];
      if (number === undefined || !raw || typeof raw !== 'object') continue;
      const l = raw as Record<string, unknown>;
      const venue = tidy(l.venue, 60);
      if (typeof l.date !== 'string' || !isDateKey(l.date)) continue;
      if (typeof l.start !== 'string' || !isTime(l.start) || typeof l.end !== 'string' || !isTime(l.end) || l.end <= l.start) continue;
      if (!venue) continue;
      lectures.push({ id: `${id}-${Number(number)}`, date: l.date, start: l.start, end: l.end, venue });
    }
  }
  lectures.sort(byTime);

  const classroom: Classroom = {
    id,
    subject,
    className,
    color: v.color,
    lecturerId: v.lecturerId,
    lecturerName,
    secret: v.secret,
    hall,
    lectures: lectures.slice(0, MAX_LECTURES),
    studentIds: [],
    rev: v.rev,
  };
  if (typeof v.seq === 'number' && Number.isInteger(v.seq) && v.seq >= 0 && v.seq <= 99_999) classroom.seq = v.seq;
  return classroom;
}

// The students who joined, as the people the screens know about. Anything that does not look right is skipped.
export function membersFromServer(value: unknown): User[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const people: User[] = [];
  for (const [uid, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!UID_PATTERN.test(uid) || !raw || typeof raw !== 'object') continue;
    const m = raw as Record<string, unknown>;
    const name = tidy(m.name, 60);
    const matric = typeof m.matric === 'string' ? cleanIdNumber(m.matric) : '';
    if (!name || !ID_NUMBER_PATTERN.test(matric)) continue;
    const person: User = { id: uid, email: emailFor(matric), name, role: 'student', source: 'online', matric };
    const className = tidy(m.className, 20);
    if (className) person.className = className;
    people.push(person);
  }
  return people;
}

// The classroom ids in a person's list that match their role.
function idsFromList(value: unknown, role: Role) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value as Record<string, unknown>)
    .filter(([id, kind]) => CLASS_ID_PATTERN.test(id) && kind === role)
    .map(([id]) => id);
}

const revFrom = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

// ---- Saying what went wrong in plain words ----

export type Action = 'sync' | 'join' | 'open';

export function describeClassroomError(code: string, action: Action) {
  switch (code) {
    case 'NETWORK':
      return 'Could not reach the server. Check your internet and try again.';
    case 'PERMISSION_DENIED':
      return action === 'sync'
        ? 'The server refused to save your classrooms. Tell the app owner: the database rules may need updating.'
        : 'The server did not allow that. Tell the app owner: the database rules may need updating.';
    case 'NOT_SIGNED_IN':
    case 'AUTH_EXPIRED':
    case 'AUTH_INVALID':
    case 'TOKEN_EXPIRED':
      return 'Your sign-in has run out. Sign out, then sign in again.';
    case 'DB_NOT_FOUND':
      return 'The database address is wrong. Tell the app owner.';
    case 'BAD_PATH':
      return 'That is not a MatrixSpace classroom link.';
    case 'SERVER':
      return 'The server had a problem. Try again in a minute.';
    default:
      return `Something went wrong (${code}). Please try again.`;
  }
}

// ---- Keeping the phone and the server the same ----

// A lecturer's classroom whose latest change the server does not have yet.
export const isDirty = (classroom: Classroom) => classroom.savedRev !== classroom.rev;

export type SyncInput = {
  uid: string;
  role: Role;
  classrooms: Classroom[]; // this person's classrooms on this phone (a lecturer's own; a student's joined)
};

export type SyncResult = {
  adopted: Classroom[]; // classrooms to take from the server
  saved: Record<string, number>; // a lecturer's classrooms the server now has, and at which rev
  members: Record<string, string[]>; // a lecturer's classrooms -> account ids of the students who joined
  people: User[]; // those students, with their names
  errors: string[]; // codes of what failed (empty = everything worked)
  requests: number;
};

export async function syncClassrooms(backend: Backend, input: SyncInput): Promise<SyncResult> {
  const { uid, role } = input;
  const result: SyncResult = { adopted: [], saved: {}, members: {}, people: [], errors: [], requests: 0 };
  const call = <T>(work: Promise<T>) => {
    result.requests++;
    return work;
  };

  let listed: string[];
  try {
    listed = idsFromList(await call(backend.get(`userClasses/${uid}`)), role);
  } catch (error) {
    result.errors.push(errorCode(error));
    return result; // without the list there is nothing safe to do
  }

  const local = new Map(input.classrooms.map((c) => [c.id, c]));
  const ids = role === 'lecturer' ? [...new Set([...local.keys(), ...listed])] : listed;

  async function one(id: string) {
    try {
      const mine = local.get(id);
      const serverRev = revFrom(await call(backend.get(`classrooms/${id}/rev`)));

      if (role === 'lecturer') {
        let ours = false; // the classroom really is this lecturer's
        if (mine && (serverRev === null || serverRev < mine.rev)) {
          // The server is behind (or has never heard of it): send the whole classroom.
          await call(backend.put(`classrooms/${id}`, classroomToServer(mine)));
          result.saved[id] = mine.rev;
          ours = true;
          // The classroom has to be there before it can be listed (the rules look for it).
          if (!listed.includes(id)) await call(backend.put(`userClasses/${uid}/${id}`, 'lecturer'));
        } else if (mine && serverRev === mine.rev) {
          result.saved[id] = mine.rev;
          ours = true;
          if (!listed.includes(id)) await call(backend.put(`userClasses/${uid}/${id}`, 'lecturer')); // repair a half-saved one
        } else if (serverRev !== null) {
          // Changed on another phone (or this phone has never seen it): take the server's.
          const doc = classroomFromServer(id, await call(backend.get(`classrooms/${id}`)));
          if (doc && doc.lecturerId === uid) {
            result.adopted.push(doc);
            result.saved[id] = doc.rev;
            ours = true;
          }
        }
        if (ours && serverRev !== null) {
          // The classroom was already on the server, so students may have joined. (A brand new one has nobody yet.)
          const people = membersFromServer(await call(backend.get(`members/${id}`)));
          result.members[id] = people.map((p) => p.id);
          result.people.push(...people);
        }
        return;
      }

      // A student only reads. A classroom that is gone from the server is left alone on the phone.
      if (serverRev === null) return;
      if (!mine || mine.rev !== serverRev) {
        const doc = classroomFromServer(id, await call(backend.get(`classrooms/${id}`)));
        if (doc) result.adopted.push(doc);
      }
    } catch (error) {
      result.errors.push(errorCode(error));
    }
  }

  for (let i = 0; i < ids.length; i += MAX_PARALLEL) {
    await Promise.all(ids.slice(i, i + MAX_PARALLEL).map(one));
  }
  result.adopted.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); // the same order on every phone
  return result;
}

// What the phone keeps that sync changes.
export type Shared = { classrooms: Classroom[]; roster: User[] };

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const samePerson = (a: User, b: User) =>
  a.id === b.id && a.name === b.name && a.matric === b.matric && a.className === b.className && a.role === b.role && a.email === b.email && a.source === b.source;

// Puts what sync found into what the phone has now. A lecturer may have changed a classroom while sync was
// away: `startRevs` is how things were when sync began, and a classroom changed since then is left alone
// (the next sync will deal with it).
export function applySync(current: Shared, startRevs: Record<string, number>, result: SyncResult, me: Pick<User, 'id' | 'role'>): Shared {
  let classrooms = current.classrooms;
  const replace = (next: Classroom) => {
    classrooms = classrooms.some((c) => c.id === next.id) ? classrooms.map((c) => (c.id === next.id ? next : c)) : [...classrooms, next];
  };

  for (const doc of result.adopted) {
    const existing = classrooms.find((c) => c.id === doc.id);
    if (me.role === 'lecturer') {
      if (existing && existing.rev !== startRevs[doc.id]) continue;
      replace({ ...doc, savedRev: doc.rev, studentIds: result.members[doc.id] ?? existing?.studentIds ?? [] });
    } else {
      replace({ ...doc, studentIds: union(existing?.studentIds ?? [], [me.id]) });
    }
  }

  for (const [id, rev] of Object.entries(result.saved)) {
    const existing = classrooms.find((c) => c.id === id);
    if (existing && existing.savedRev !== rev) replace({ ...existing, savedRev: rev });
  }
  for (const [id, studentIds] of Object.entries(result.members)) {
    const existing = classrooms.find((c) => c.id === id);
    if (existing && !sameList(existing.studentIds, studentIds)) replace({ ...existing, studentIds });
  }

  // Nothing is replaced when nothing changed, so a sync that finds nothing new does not touch the phone's data.
  let roster = current.roster;
  if (result.people.length > 0) {
    const fresh = new Map(result.people.map((p) => [p.id, p]));
    const merged = roster.map((p) => fresh.get(p.id) ?? p);
    for (const p of fresh.values()) if (!roster.some((r) => r.id === p.id)) merged.push(p);
    if (merged.length !== roster.length || merged.some((p, i) => !samePerson(p, roster[i]))) roster = merged;
  }
  return { classrooms, roster };
}

// ---- A student looks at a classroom, then joins it ----

export type ClassroomResult = { ok: true; classroom: Classroom } | { ok: false; message: string };

const NOT_FOUND = 'That classroom was not found. Ask your lecturer to open MatrixSpace once so it is saved online, then try again.';

// Reads one classroom by its id (what a short link holds). Nothing is changed.
export async function previewClassroom(backend: Backend, id: string): Promise<ClassroomResult> {
  if (!CLASS_ID_PATTERN.test(id)) return { ok: false, message: 'That is not a MatrixSpace classroom link.' };
  try {
    const value = await backend.get(`classrooms/${id}`);
    if (value === null) return { ok: false, message: NOT_FOUND };
    const classroom = classroomFromServer(id, value);
    return classroom ? { ok: true, classroom } : { ok: false, message: 'That classroom could not be read. Ask your lecturer to check it.' };
  } catch (error) {
    return { ok: false, message: describeClassroomError(errorCode(error), 'open') };
  }
}

// Adds the student to the classroom: first to the classroom's list of students, then to their own list.
export async function joinClassroomOnline(backend: Backend, student: User, id: string): Promise<ClassroomResult> {
  if (student.role !== 'student' || student.source !== 'online' || !student.matric) {
    return { ok: false, message: 'Only a student with a matric no. can join a classroom.' };
  }
  const found = await previewClassroom(backend, id);
  if (!found.ok) return found;
  try {
    const member: Record<string, string> = { name: student.name, matric: student.matric };
    if (student.className) member.className = student.className;
    await backend.put(`members/${id}/${student.id}`, member);
    await backend.put(`userClasses/${student.id}/${id}`, 'student');
  } catch (error) {
    return { ok: false, message: describeClassroomError(errorCode(error), 'join') };
  }
  return { ok: true, classroom: { ...found.classroom, studentIds: [student.id] } };
}
