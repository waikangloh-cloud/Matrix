// SAMPLE DATA ONLY. Replace with your real classes, or load them from a server later.
import { addDays, dateKey } from '@/logic/dates';

import type { AttendanceRecord, AttendanceStatus, Lecture, User } from './types';

export const USERS: User[] = [
  { id: 'S001', name: 'Demo Student 1', role: 'student', password: 'demo123' },
  { id: 'S002', name: 'Demo Student 2', role: 'student', password: 'demo123' },
  { id: 'S003', name: 'Demo Student 3', role: 'student', password: 'demo123' },
  { id: 'L001', name: 'Demo Lecturer', role: 'lecturer', password: 'demo123' },
];

export const STUDENTS = USERS.filter((user) => user.role === 'student');

const SUBJECTS = {
  math: { subject: 'Mathematics', color: '#b8470a' },
  chem: { subject: 'Chemistry', color: '#0b7285' },
  phys: { subject: 'Physics', color: '#6741d9' },
  comp: { subject: 'Computer Science', color: '#a61e4d' },
  eng: { subject: 'English', color: '#495867' },
};

function lecture(day: Lecture['day'], key: keyof typeof SUBJECTS, start: string, end: string, venue: string): Lecture {
  return { id: `${day}-${key}`, day, start, end, venue, ...SUBJECTS[key] };
}

export const LECTURES: Lecture[] = [
  lecture(1, 'math', '08:00', '10:00', 'Lecture Hall A'),
  lecture(1, 'chem', '10:00', '12:00', 'Lecture Hall B'),
  lecture(1, 'phys', '14:00', '16:00', 'Lecture Hall A'),
  lecture(2, 'comp', '08:00', '10:00', 'Computer Lab 1'),
  lecture(2, 'eng', '10:00', '12:00', 'Tutorial Room 3'),
  lecture(2, 'math', '14:00', '15:00', 'Lecture Hall A'),
  lecture(3, 'phys', '08:00', '10:00', 'Lecture Hall B'),
  lecture(3, 'chem', '10:00', '12:00', 'Chemistry Lab'),
  lecture(3, 'comp', '14:00', '16:00', 'Computer Lab 1'),
  lecture(4, 'math', '08:00', '10:00', 'Lecture Hall A'),
  lecture(4, 'eng', '10:00', '12:00', 'Tutorial Room 3'),
  lecture(4, 'chem', '14:00', '15:00', 'Lecture Hall B'),
  lecture(5, 'phys', '08:00', '10:00', 'Lecture Hall A'),
  lecture(5, 'comp', '10:00', '12:00', 'Computer Lab 1'),
];

// Made-up history for the past week, so the Records screen shows all four colours.
export function sampleRecords(today: Date): AttendanceRecord[] {
  const pattern: AttendanceStatus[] = ['present', 'present', 'absent', 'present', 'mc', 'present', 'pending', 'present'];
  const records: AttendanceRecord[] = [];
  for (let daysAgo = 1; daysAgo <= 7; daysAgo++) {
    const date = addDays(today, -daysAgo);
    for (const item of LECTURES.filter((l) => l.day === date.getDay())) {
      for (const student of STUDENTS) {
        const status = pattern[records.length % pattern.length];
        records.push({ studentId: student.id, lectureId: item.id, date: dateKey(date), status, note: 'Sample data' });
      }
    }
  }
  return records;
}
