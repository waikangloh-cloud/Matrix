// Where the app's data lives. Everything is saved on this phone first. A person who registered with a
// matric no. or lecturer code (an "online" account) is also known to the server (see backend/firebase.ts),
// which keeps their name, role and class so any phone can sign them in, and their classrooms (see
// logic/online-classrooms.ts: the phone sends changes up and fetches other people's changes in the background).
// Attendance of an online lecturer's classroom is kept on the server too (see logic/online-attendance.ts): starting
// and ending attendance, checking in, approving and rejecting go to the server first. MC letters, and the
// attendance of demo and MOE classrooms, are still kept on the phone only.
// The screens only use useApp(), so most of them do not change when data moves to a server.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { backend } from '@/backend';
import { CONFIG } from '@/constants/config';
import { useOnlineSync } from '@/hooks/use-online-sync';
import { findLecture, highestNumber, makeSecret, newClassroomId } from '@/logic/classroom';
import { byTime, formatTime } from '@/logic/dates';
import { restoreOnline } from '@/logic/online-account';
import {
  isOnlineClassroom,
  NO_ATTENDANCE,
  sendCheckInOnline,
  sendReviewOnline,
  setSessionOnline,
  type Attendance,
  type CheckInEntry,
} from '@/logic/online-attendance';
import { joinClassroomOnline, type ClassroomResult, type Shared } from '@/logic/online-classrooms';
import { looksLikeAccount } from '@/logic/people';
import { applyMc, markAbsentees, saveRecord } from '@/logic/records';

import { sampleRecords, seedClassrooms, STUDENTS, USERS } from './sample-data';
import type { MoeProfile } from '@/logic/google-token';

import type {
  AttendanceRecord,
  BlockedAttempt,
  Classroom,
  Coordinates,
  Lecture,
  McSubmission,
  Role,
  SessionState,
  User,
} from './types';

type Data = {
  userId: string | null;
  accounts: User[]; // real people who signed in on this phone (online accounts and MOE accounts)
  roster: User[]; // students of an online lecturer's classrooms, as the server listed them (names and matric nos.)
  classrooms: Classroom[];
  records: AttendanceRecord[];
  mcs: McSubmission[];
  blocked: BlockedAttempt[];
  sessions: Record<string, SessionState>; // by lecture id (an online classroom's come from the server)
  pulled: Record<string, boolean>; // online lectures whose attendance has ended and whose final list this phone already has
};

type PendingSignIn = { userId: string; code: string; expiresAt: number; triesLeft: number };

// A new key whenever the shape of the saved data changes, so old data is never misread.
const STORAGE_KEY = 'matrixspace-demo-v2';
const OLD_KEYS = ['matrixspace-demo-v1'];

function freshData(): Data {
  const today = new Date();
  const classrooms = seedClassrooms(today);
  return { userId: null, accounts: [], roster: [], classrooms, records: sampleRecords(classrooms, today), mcs: [], blocked: [], sessions: {}, pulled: {} };
}

const NO_CLASSROOMS: Classroom[] = [];

// Saved data comes back as text: use it only if it still looks right.
function readSaved(saved: string | null): Data {
  if (!saved) return freshData();
  try {
    const data = JSON.parse(saved) as Partial<Data>;
    const looksRight =
      Array.isArray(data.classrooms) && Array.isArray(data.records) && Array.isArray(data.mcs) && Array.isArray(data.blocked);
    if (!looksRight) return freshData();
    // Data saved before MOE sign-in existed has no accounts yet, and data saved before classrooms were online has no roster.
    const accounts = Array.isArray(data.accounts) ? data.accounts.filter(looksLikeAccount) : [];
    const roster = Array.isArray(data.roster) ? data.roster.filter((p) => looksLikeAccount(p) && p.role === 'student' && p.source === 'online') : [];
    // Data saved before attendance was online has no list of lectures already copied.
    const pulled = data.pulled && typeof data.pulled === 'object' && !Array.isArray(data.pulled) ? data.pulled : {};
    return { ...(data as Data), accounts, roster, pulled };
  } catch {
    return freshData();
  }
}

function newSignIn(userId: string): PendingSignIn {
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  return { userId, code, expiresAt: Date.now() + CONFIG.signInCodeSeconds * 1000, triesLeft: 3 };
}

function useStore() {
  const [data, setData] = useState<Data | null>(null);
  const [signIn, setSignIn] = useState<PendingSignIn | null>(null);
  // A classroom link opened before signing in. Kept only while the app is open, so the person
  // can be taken back to it after signing in.
  const [pendingJoin, setPendingJoin] = useState<string | null>(null);
  // Someone who just signed in with an MOE account for the first time and still has to say
  // whether they are a student or a lecturer (Google does not know that).
  const [newMoe, setNewMoe] = useState<MoeProfile | null>(null);
  // True once the saved online sign-in has been checked (the background sync waits for it).
  const [restored, setRestored] = useState(false);

  // Load saved data once, then save again after every change.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(readSaved, freshData)
      .then(async (loaded) => {
        setData(loaded);

        // Someone signed in online last time: is that sign-in still good? The screens do not wait for
        // the answer. Only a sure "no" (the account was removed, or its password was changed) signs
        // the person out here; no internet keeps them signed in.
        const online = loaded.accounts.find((a) => a.source === 'online' && a.id === loaded.userId);
        if (online) {
          const result = await restoreOnline(backend);
          const stillGood = result.kind === 'offline' || (result.kind === 'ok' && result.uid === online.id);
          if (!stillGood) setData((current) => (current && current.userId === online.id ? { ...current, userId: null } : current));
        }
        setRestored(true);
      });
    for (const key of OLD_KEYS) AsyncStorage.removeItem(key).catch(() => {});
  }, []);

  useEffect(() => {
    if (data) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(console.warn);
  }, [data]);

  // Everyone this phone knows: the demo people, the real accounts, and the students of an online lecturer's
  // classrooms (an account on this phone wins over the same person in the roster).
  const people = data
    ? [...USERS, ...data.accounts, ...data.roster.filter((p) => ![...USERS, ...data.accounts].some((known) => known.id === p.id))]
    : USERS;
  const user = data ? (people.find((u) => u.id === data.userId) ?? null) : null;

  // What the background sync found goes into the phone's data. If it found nothing new, nothing changes.
  const applyShared = useCallback((update: (shared: Shared) => Shared) => {
    setData((current) => {
      if (!current) return current;
      const next = update({ classrooms: current.classrooms, roster: current.roster });
      return next.classrooms === current.classrooms && next.roster === current.roster ? current : { ...current, ...next };
    });
  }, []);
  // The same for attendance: what the server has about attendance sessions and check-ins.
  const applyAttendanceShared = useCallback((update: (attendance: Attendance) => Attendance) => {
    setData((current) => {
      if (!current) return current;
      const { records, blocked, sessions, pulled } = current;
      const next = update({ records, blocked, sessions, pulled });
      const same = next.records === records && next.blocked === blocked && next.sessions === sessions && next.pulled === pulled;
      return same ? current : { ...current, ...next };
    });
  }, []);
  const {
    status: sync,
    syncNow,
    refreshLecture,
  } = useOnlineSync({
    ready: restored && data !== null,
    user,
    classrooms: data?.classrooms ?? NO_CLASSROOMS,
    records: data?.records ?? NO_ATTENDANCE.records,
    blocked: data?.blocked ?? NO_ATTENDANCE.blocked,
    sessions: data?.sessions ?? NO_ATTENDANCE.sessions,
    pulled: data?.pulled ?? NO_ATTENDANCE.pulled,
    apply: applyShared,
    applyAttendance: applyAttendanceShared,
  });

  if (!data) return null; // still loading

  const change = (update: (current: Data) => Partial<Data>) =>
    setData((current) => current && { ...current, ...update(current) });

  // Changes one classroom.
  const changeClassroom = (id: string, update: (classroom: Classroom) => Classroom) =>
    change((d) => ({ classrooms: d.classrooms.map((c) => (c.id === id ? update(c) : c)) }));

  // Removes lectures from a classroom (one change, so one save online). Also forgets the records, blocked attempts and
  // attendance sessions of those lectures.
  const dropLectures = (classroomId: string, lectureIds: string[]) => {
    const gone = new Set(lectureIds);
    const keep = <T,>(map: Record<string, T>) => Object.fromEntries(Object.entries(map).filter(([id]) => !gone.has(id)));
    change((d) => ({
      classrooms: d.classrooms.map((c) =>
        c.id === classroomId ? { ...c, lectures: c.lectures.filter((l) => !gone.has(l.id)), rev: c.rev + 1 } : c,
      ),
      records: d.records.filter((r) => !gone.has(r.lectureId)),
      blocked: d.blocked.filter((b) => !gone.has(b.lectureId)),
      sessions: keep(d.sessions),
      pulled: keep(d.pulled),
    }));
  };

  // A student joins from a link. If this phone already has the classroom, only the student
  // is added, unless the link is newer (the lecturer changed the schedule or hall).
  const joinLocally = (incoming: Classroom, studentId: string) =>
    change((d) => {
      const existing = d.classrooms.find((c) => c.id === incoming.id);
      if (!existing) return { classrooms: [...d.classrooms, { ...incoming, studentIds: [studentId] }] };
      const newer = incoming.rev > existing.rev && incoming.lecturerId === existing.lecturerId;
      const base = newer ? { ...incoming, studentIds: existing.studentIds } : existing;
      const joined = { ...base, studentIds: [...new Set([...base.studentIds, studentId])] };
      return { classrooms: d.classrooms.map((c) => (c.id === existing.id ? joined : c)) };
    });

  // The lecture and classroom, when they are an online classroom's and this phone is signed in online.
  const onlineLecture = (lectureId: string) => {
    const found = findLecture(data.classrooms, lectureId);
    return found && user?.source === 'online' && isOnlineClassroom(found.classroom) ? found : null;
  };

  // Starts or ends attendance. For an online classroom the server is told first, and the classroom has to be
  // there by then (the server looks for its lecturer), so a classroom that was never saved is saved first.
  const changeSession = async (lectureId: string, state: SessionState): Promise<string | null> => {
    const online = onlineLecture(lectureId);
    if (online) {
      if (online.classroom.lecturerId !== user?.id) return 'Only the lecturer of this classroom can do that.';
      if (online.classroom.savedRev === undefined) await syncNow();
      const outcome = await setSessionOnline(backend, online.classroom, online.lecture, state);
      if (!outcome.ok) return outcome.message;
    }
    change((d) => {
      const found = findLecture(d.classrooms, lectureId);
      const markAbsent = state === 'closed' && !online && found !== null;
      return {
        sessions: { ...d.sessions, [lectureId]: state },
        records: markAbsent && found ? markAbsentees(d.records, found.classroom.studentIds, lectureId) : d.records,
      };
    });
    return null;
  };

  return {
    data,
    people,
    signIn,
    user,
    pendingJoin,
    setPendingJoin,
    newMoe,
    sync, // how the background sync of an online account is doing: { phase, message, at }
    syncNow, // sync right now (resolves when done)
    refreshLecture, // look at one lecture's attendance on the server right now (for the screens that show it live)

    // ---- Signing in ----

    // Step 1: look the email up. The person's name and details come from the account list,
    // not from anything they type. Returns an error message, or null if the email is known.
    startSignIn(email: string) {
      const found = USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) return 'This email is not in the demo list. Use a demo account.';
      setSignIn(newSignIn(found.id));
      return null;
    },

    resendCode() {
      if (signIn) setSignIn(newSignIn(signIn.userId));
    },

    // Step 2: check the one-time code. Returns an error message, or null if correct.
    verifyCode(entered: string) {
      if (!signIn) return 'Please sign in again.';
      if (Date.now() > signIn.expiresAt) return 'This code has expired. Ask for a new code.';
      if (signIn.triesLeft <= 0) return 'Too many wrong tries. Ask for a new code.';
      if (entered !== signIn.code) {
        setSignIn({ ...signIn, triesLeft: signIn.triesLeft - 1 });
        return `Wrong code. Tries left: ${signIn.triesLeft - 1}.`;
      }
      change(() => ({ userId: signIn.userId }));
      setSignIn(null);
      return null;
    },

    signOut() {
      backend.signOut().catch(() => {}); // also forget the sign-in with the server (nothing happens if there was none)
      change(() => ({ userId: null }));
    },

    // Sign in a person whose matric no. or lecturer code and password were just accepted by the server
    // (see online-account.ts). The user comes from the server, not from anything typed on the screen.
    signInOnline(account: User) {
      if (!looksLikeAccount(account) || account.source !== 'online') return;
      change((d) => ({ accounts: [...d.accounts.filter((a) => a.id !== account.id), account], userId: account.id }));
    },

    // Sign in with an MOE account that has already been checked (see google-token.ts).
    // "resume" is a classroom link the person was opening, so the app can take them back to it.
    signInWithMoe(profile: MoeProfile, resume?: string) {
      if (resume) setPendingJoin(resume);
      const id = profile.id;
      if (data.accounts.some((a) => a.id === id)) {
        change((d) => ({
          accounts: d.accounts.map((a) => (a.id === id ? { ...a, email: profile.email, name: profile.name } : a)),
          userId: id,
        }));
        setNewMoe(null);
      } else {
        setNewMoe(profile); // first time here: ask for the role and class
      }
    },

    // The person's answer to "student or lecturer?". Google cannot tell us.
    finishMoeProfile(input: { role: Role; className: string }) {
      if (!newMoe) return;
      const account: User = {
        id: newMoe.id,
        email: newMoe.email,
        name: newMoe.name,
        role: input.role,
        className: input.role === 'student' ? input.className : undefined,
        source: 'google',
      };
      change((d) => ({ accounts: [...d.accounts.filter((a) => a.id !== account.id), account], userId: account.id }));
      setNewMoe(null);
    },

    cancelMoeProfile() {
      setNewMoe(null);
    },

    // A person with an MOE account changes their answer to "student or lecturer?".
    updateMoeProfile(input: { role: Role; className: string }) {
      if (!user || user.source !== 'google') return;
      const id = user.id;
      change((d) => ({
        accounts: d.accounts.map((a) =>
          a.id === id ? { ...a, role: input.role, className: input.role === 'student' ? input.className : undefined } : a,
        ),
      }));
    },

    // Wipes everything this app saved on the phone: accounts, classrooms, records, MC letters.
    // An online account itself stays on the server: the person can sign in again with their number.
    eraseThisPhone() {
      backend.signOut().catch(() => {});
      setNewMoe(null);
      setSignIn(null);
      setPendingJoin(null);
      setData(freshData());
    },

    // ---- Classrooms (lecturer) ----

    // Returns the new classroom's id.
    createClassroom(input: { subject: string; className: string; color: string }) {
      const classroom: Classroom = {
        id: newClassroomId(),
        subject: input.subject.trim(),
        className: input.className.trim(),
        color: input.color,
        lecturerId: user?.id ?? '',
        lecturerName: user?.name ?? '',
        secret: makeSecret(),
        hall: null,
        lectures: [],
        studentIds: [],
        rev: 1,
      };
      change((d) => ({ classrooms: [...d.classrooms, classroom] }));
      return classroom.id;
    },

    addLectures(classroomId: string, lectures: Lecture[]) {
      changeClassroom(classroomId, (c) => ({
        ...c,
        lectures: [...c.lectures, ...lectures].sort(byTime),
        seq: Math.max(c.seq ?? 0, highestNumber(lectures)), // a lecture number is never used twice
        rev: c.rev + 1,
      }));
    },

    // Also forgets the records, blocked attempts and attendance session of that lecture.
    removeLecture(classroomId: string, lectureId: string) {
      dropLectures(classroomId, [lectureId]);
    },

    // The same for several lectures at once (a weekly lecture that was set up wrongly).
    removeLectures(classroomId: string, lectureIds: string[]) {
      dropLectures(classroomId, lectureIds);
    },

    setHall(classroomId: string, hall: Coordinates | null) {
      changeClassroom(classroomId, (c) => ({ ...c, hall, rev: c.rev + 1 }));
    },

    // Demo only: in a real version students appear by themselves when they join.
    addSampleStudents(classroomId: string) {
      changeClassroom(classroomId, (c) => ({
        ...c,
        studentIds: [...new Set([...c.studentIds, ...STUDENTS.map((s) => s.id)])],
      }));
    },

    // ---- Classrooms (student) ----

    joinClassroom: joinLocally,

    // A student with an online account joins a classroom saved online (a short link): the server is told
    // first, and only when it agrees does the classroom appear on this phone.
    async joinOnline(classroomId: string): Promise<ClassroomResult> {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const result = await joinClassroomOnline(backend, user, classroomId);
      if (result.ok) joinLocally(result.classroom, user.id);
      return result;
    },

    // ---- Attendance ----
    // These return what went wrong in plain words, or null when it worked. For an online classroom the server is
    // told first and the phone only changes when the server agreed; other classrooms stay on the phone, as before.

    addRecord(record: AttendanceRecord) {
      change((d) => ({ records: saveRecord(d.records, record) }));
    },

    addBlockedAttempt(attempt: BlockedAttempt) {
      change((d) => ({ blocked: [attempt, ...d.blocked] }));
    },

    // A student sends attendance: the code and the location were already judged on the phone.
    async sendCheckIn(lectureId: string, entry: CheckInEntry): Promise<string | null> {
      const online = onlineLecture(lectureId);
      if (online && user) {
        const outcome = await sendCheckInOnline(backend, user.id, online.classroom, online.lecture, entry);
        if (!outcome.ok) return outcome.message;
        if (entry.kind === 'checked') {
          const record: AttendanceRecord = { studentId: user.id, lectureId, status: entry.status, note: entry.note };
          change((d) => ({ records: saveRecord(d.records, record) }));
        }
        return null;
      }
      if (user) {
        if (entry.kind === 'checked') {
          const record: AttendanceRecord = { studentId: user.id, lectureId, status: entry.status, note: entry.note };
          change((d) => ({ records: saveRecord(d.records, record) }));
        } else {
          const attempt: BlockedAttempt = { studentId: user.id, lectureId, time: formatTime(new Date()), reason: entry.reason };
          change((d) => ({ blocked: [attempt, ...d.blocked] }));
        }
      }
      return null;
    },

    // The lecturer approves (present) or rejects (absent) a student whose check-in was waiting.
    async reviewCheckIn(lectureId: string, studentId: string, approve: boolean): Promise<string | null> {
      const record: AttendanceRecord = {
        studentId,
        lectureId,
        status: approve ? 'present' : 'absent',
        note: approve ? 'Approved by lecturer' : 'Rejected by lecturer',
      };
      const online = onlineLecture(lectureId);
      if (online) {
        const outcome = await sendReviewOnline(backend, online.classroom, online.lecture, record);
        if (!outcome.ok) return outcome.message;
      }
      change((d) => ({ records: saveRecord(d.records, record) }));
      return null;
    },

    openSession: (lectureId: string) => changeSession(lectureId, 'open'),

    // Ending attendance marks everyone who did not check in as absent (an online classroom works that out by
    // itself: a student with no check-in is absent once attendance has ended).
    closeSession: (lectureId: string) => changeSession(lectureId, 'closed'),

    // Saves the MC and returns how many lectures it covers.
    sendMc(mc: Omit<McSubmission, 'id'>) {
      const lectures = data.classrooms.filter((c) => c.studentIds.includes(mc.studentId)).flatMap((c) => c.lectures);
      const { count } = applyMc(data.records, lectures, mc.studentId, mc.startDate, mc.days);
      change((d) => ({
        records: applyMc(d.records, lectures, mc.studentId, mc.startDate, mc.days).records,
        mcs: [{ ...mc, id: String(Date.now()) }, ...d.mcs],
      }));
      return count;
    },

    resetData() {
      change((d) => ({ ...freshData(), userId: d.userId, accounts: d.accounts }));
    },
  };
}

type Store = NonNullable<ReturnType<typeof useStore>>;

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  if (!store) return null;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useApp() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useApp() must be used inside <StoreProvider>');
  return store;
}
