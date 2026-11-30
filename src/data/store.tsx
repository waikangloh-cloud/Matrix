// DEMO "BACKEND": everything is saved on this phone only.
// To share data between phones, replace the functions in this file with calls to a
// server (for example Supabase). The screens only use useApp(), so most stay the same.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { CONFIG, SIMULATED_SPOT } from '@/constants/config';
import { applyMc, markAbsentees, saveRecord } from '@/logic/records';

import { LECTURES, sampleRecords, STUDENTS, USERS } from './sample-data';
import type { AttendanceRecord, BlockedAttempt, Coordinates, McSubmission, Role, SessionState } from './types';

type Data = {
  userId: string | null;
  records: AttendanceRecord[];
  mcs: McSubmission[];
  blocked: BlockedAttempt[];
  sessions: Record<string, SessionState>;
  hall: Coordinates | null;
};

type PendingSignIn = { userId: string; code: string; expiresAt: number; triesLeft: number };

const STORAGE_KEY = 'matrixspace-demo-v1';

export const sessionKey = (lectureId: string, date: string) => `${lectureId}|${date}`;

function freshData(): Data {
  // The phone preview starts with the hall already set, so check-in works straight away.
  const hall = CONFIG.simulateLocation ? SIMULATED_SPOT : null;
  return { userId: null, records: sampleRecords(new Date()), mcs: [], blocked: [], sessions: {}, hall };
}

function newSignIn(userId: string): PendingSignIn {
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  return { userId, code, expiresAt: Date.now() + CONFIG.signInCodeSeconds * 1000, triesLeft: 3 };
}

function useStore() {
  const [data, setData] = useState<Data | null>(null);
  const [signIn, setSignIn] = useState<PendingSignIn | null>(null);

  // Load saved data once, then save again after every change.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => setData(saved ? JSON.parse(saved) : freshData()))
      .catch(() => setData(freshData()));
  }, []);

  useEffect(() => {
    if (data) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(console.warn);
  }, [data]);

  if (!data) return null; // still loading

  const change = (update: (current: Data) => Partial<Data>) =>
    setData((current) => current && { ...current, ...update(current) });

  return {
    data,
    signIn,
    user: USERS.find((u) => u.id === data.userId) ?? null,

    // Step 1: check ID and password. Returns an error message, or null if correct.
    startSignIn(role: Role, id: string, password: string) {
      const user = USERS.find((u) => u.role === role && u.id.toLowerCase() === id.trim().toLowerCase());
      if (!user || user.password !== password) return 'Wrong ID or password for this role.';
      setSignIn(newSignIn(user.id));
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

    addRecord(record: AttendanceRecord) {
      change((d) => ({ records: saveRecord(d.records, record) }));
    },

    addBlockedAttempt(attempt: BlockedAttempt) {
      change((d) => ({ blocked: [attempt, ...d.blocked] }));
    },

    openSession(lectureId: string, date: string) {
      change((d) => ({ sessions: { ...d.sessions, [sessionKey(lectureId, date)]: 'open' } }));
    },

    // Ending attendance marks everyone who did not check in as absent.
    closeSession(lectureId: string, date: string) {
      const studentIds = STUDENTS.map((s) => s.id);
      change((d) => ({
        sessions: { ...d.sessions, [sessionKey(lectureId, date)]: 'closed' },
        records: markAbsentees(d.records, studentIds, lectureId, date),
      }));
    },

    // Saves the MC and returns how many classes it covers.
    sendMc(mc: Omit<McSubmission, 'id'>) {
      const { count } = applyMc(data.records, LECTURES, mc.studentId, mc.startDate, mc.days);
      change((d) => ({
        records: applyMc(d.records, LECTURES, mc.studentId, mc.startDate, mc.days).records,
        mcs: [{ ...mc, id: String(Date.now()) }, ...d.mcs],
      }));
      return count;
    },

    setHall(hall: Coordinates | null) {
      change(() => ({ hall }));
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
