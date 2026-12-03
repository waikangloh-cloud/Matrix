// DEMO "BACKEND": everything is saved on this phone only.
// To share data between phones, replace the functions in this file with calls to a
// server (for example Firebase or Supabase). The screens only use useApp(), so most stay the same.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { CONFIG } from '@/constants/config';
import { findLecture, makeSecret, newClassroomId } from '@/logic/classroom';
import { byTime } from '@/logic/dates';
import { applyMc, markAbsentees, saveRecord } from '@/logic/records';

import { sampleRecords, seedClassrooms, STUDENTS, USERS } from './sample-data';
import type {
  AttendanceRecord,
  BlockedAttempt,
  Classroom,
  Coordinates,
  Lecture,
  McSubmission,
  SessionState,
} from './types';

type Data = {
  userId: string | null;
  classrooms: Classroom[];
  records: AttendanceRecord[];
  mcs: McSubmission[];
  blocked: BlockedAttempt[];
  sessions: Record<string, SessionState>; // by lecture id
};

type PendingSignIn = { userId: string; code: string; expiresAt: number; triesLeft: number };

// A new key whenever the shape of the saved data changes, so old data is never misread.
const STORAGE_KEY = 'matrixspace-demo-v2';
const OLD_KEYS = ['matrixspace-demo-v1'];

function freshData(): Data {
  const today = new Date();
  const classrooms = seedClassrooms(today);
  return { userId: null, classrooms, records: sampleRecords(classrooms, today), mcs: [], blocked: [], sessions: {} };
}

// Saved data comes back as text: use it only if it still looks right.
function readSaved(saved: string | null): Data {
  if (!saved) return freshData();
  try {
    const data = JSON.parse(saved) as Partial<Data>;
    const looksRight =
      Array.isArray(data.classrooms) && Array.isArray(data.records) && Array.isArray(data.mcs) && Array.isArray(data.blocked);
    return looksRight ? (data as Data) : freshData();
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

  // Load saved data once, then save again after every change.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => setData(readSaved(saved)))
      .catch(() => setData(freshData()));
    for (const key of OLD_KEYS) AsyncStorage.removeItem(key).catch(() => {});
  }, []);

  useEffect(() => {
    if (data) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(console.warn);
  }, [data]);

  if (!data) return null; // still loading

  const change = (update: (current: Data) => Partial<Data>) =>
    setData((current) => current && { ...current, ...update(current) });

  // Changes one classroom.
  const changeClassroom = (id: string, update: (classroom: Classroom) => Classroom) =>
    change((d) => ({ classrooms: d.classrooms.map((c) => (c.id === id ? update(c) : c)) }));

  const user = USERS.find((u) => u.id === data.userId) ?? null;

  return {
    data,
    signIn,
    user,
    pendingJoin,
    setPendingJoin,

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
      change(() => ({ userId: null }));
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
      changeClassroom(classroomId, (c) => ({ ...c, lectures: [...c.lectures, ...lectures].sort(byTime), rev: c.rev + 1 }));
    },

    // Also forgets the records, blocked attempts and attendance session of that lecture.
    removeLecture(classroomId: string, lectureId: string) {
      change((d) => {
        const sessions = { ...d.sessions };
        delete sessions[lectureId];
        return {
          classrooms: d.classrooms.map((c) =>
            c.id === classroomId ? { ...c, lectures: c.lectures.filter((l) => l.id !== lectureId), rev: c.rev + 1 } : c,
          ),
          records: d.records.filter((r) => r.lectureId !== lectureId),
          blocked: d.blocked.filter((b) => b.lectureId !== lectureId),
          sessions,
        };
      });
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

    // A student joins from a link. If this phone already has the classroom, only the student
    // is added, unless the link is newer (the lecturer changed the schedule or hall).
    joinClassroom(incoming: Classroom, studentId: string) {
      change((d) => {
        const existing = d.classrooms.find((c) => c.id === incoming.id);
        if (!existing) return { classrooms: [...d.classrooms, { ...incoming, studentIds: [studentId] }] };
        const newer = incoming.rev > existing.rev && incoming.lecturerId === existing.lecturerId;
        const base = newer ? { ...incoming, studentIds: existing.studentIds } : existing;
        const joined = { ...base, studentIds: [...new Set([...base.studentIds, studentId])] };
        return { classrooms: d.classrooms.map((c) => (c.id === existing.id ? joined : c)) };
      });
    },

    // ---- Attendance ----

    addRecord(record: AttendanceRecord) {
      change((d) => ({ records: saveRecord(d.records, record) }));
    },

    addBlockedAttempt(attempt: BlockedAttempt) {
      change((d) => ({ blocked: [attempt, ...d.blocked] }));
    },

    openSession(lectureId: string) {
      change((d) => ({ sessions: { ...d.sessions, [lectureId]: 'open' } }));
    },

    // Ending attendance marks everyone who did not check in as absent.
    closeSession(lectureId: string) {
      change((d) => {
        const found = findLecture(d.classrooms, lectureId);
        return {
          sessions: { ...d.sessions, [lectureId]: 'closed' },
          records: found ? markAbsentees(d.records, found.classroom.studentIds, lectureId) : d.records,
        };
      });
    },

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
      change((d) => ({ ...freshData(), userId: d.userId }));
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
