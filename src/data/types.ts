// The shapes of the app's data. A real database would have a table for each.
export type Role = 'student' | 'lecturer';

export type User = { id: string; name: string; role: Role; password: string };

export type Lecture = {
  id: string;
  subject: string;
  color: string;
  day: 1 | 2 | 3 | 4 | 5; // 1 = Monday
  start: string; // "08:00"
  end: string;
  venue: string;
};

export type AttendanceStatus = 'present' | 'pending' | 'absent' | 'mc';

export type AttendanceRecord = {
  studentId: string;
  lectureId: string;
  date: string; // "2026-11-30"
  status: AttendanceStatus;
  note?: string;
};

export type McSubmission = {
  id: string;
  studentId: string;
  startDate: string;
  days: number;
  clinic: string;
  reason: string;
  photoUri: string;
};

// A check-in that was blocked, shown to the lecturer.
export type BlockedAttempt = {
  studentId: string;
  lectureId: string;
  date: string;
  time: string;
  reason: string;
};

export type Coordinates = { latitude: number; longitude: number };

export type SessionState = 'open' | 'closed';
