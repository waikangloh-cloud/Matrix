// The shapes of the app's data. A real database would have a table for each.
export type Role = 'student' | 'lecturer';

// A person using the app. Demo people are listed in sample-data.ts. A real person is one of:
//   'online'  registered with a matric no. (student) or lecturer code (lecturer) and a password. The
//             server keeps the details, so any phone can sign in. "id" is the online account's id.
//   'google'  signed in with an MOE (Google) account: the name and email come from Google, the role
//             and class from the person. Only saved on this phone.
export type User = {
  id: string;
  email: string; // for an 'online' person this is a made-up address built from the number: never shown
  name: string;
  role: Role;
  className?: string;
  source?: 'google' | 'online'; // missing = a demo person
  matric?: string; // the matric no. or lecturer code of an 'online' person
};

export type Coordinates = { latitude: number; longitude: number };

// One lecture on one day. The id is unique across the whole app, for example "k3j9x2ab-1".
export type Lecture = {
  id: string;
  date: string; // "2026-12-03"
  start: string; // "08:00"
  end: string;
  venue: string;
};

// A virtual classroom: one subject taught to one class by one lecturer.
export type Classroom = {
  id: string;
  subject: string; // "Mathematics Lecture"
  className: string; // "F4T17"
  color: string;
  lecturerId: string;
  lecturerName: string;
  secret: string; // makes the attendance code. Demo only: a real server keeps this to itself
  hall: Coordinates | null;
  lectures: Lecture[];
  studentIds: string[]; // who joined (online: the account ids the server lists; otherwise on this phone)
  seq?: number; // the highest lecture number ever used, so a number is never used twice after a lecture is removed
  rev: number; // goes up each time the lecturer changes the classroom
  savedRev?: number; // online classrooms: the rev the server has. Different from rev = not saved online yet
};

export type AttendanceStatus = 'present' | 'pending' | 'absent' | 'mc';

export type AttendanceRecord = {
  studentId: string;
  lectureId: string;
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
  time: string;
  reason: string;
};

export type SessionState = 'open' | 'closed';
