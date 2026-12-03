// SAMPLE DATA ONLY. A real version reads people from the school's accounts and classes
// from the lecturers who create them.
import { CONFIG, SIMULATED_SPOT } from '@/constants/config';
import { addDays, dateKey } from '@/logic/dates';

import type { AttendanceRecord, AttendanceStatus, Classroom, User } from './types';

// These emails end in ".example", a name that can never belong to a real website.
export const USERS: User[] = [
  { id: 'S001', email: 'student1@moe-demo.example', name: 'Demo Student 1', role: 'student', className: 'F4T17' },
  { id: 'S002', email: 'student2@moe-demo.example', name: 'Demo Student 2', role: 'student', className: 'F4T17' },
  { id: 'S003', email: 'student3@moe-demo.example', name: 'Demo Student 3', role: 'student', className: 'F4T17' },
  { id: 'L001', email: 'lecturer1@moe-demo.example', name: 'Demo Lecturer', role: 'lecturer' },
];

export const STUDENTS = USERS.filter((user) => user.role === 'student');
export const DEMO_STUDENT_EMAIL = USERS[0].email;
export const DEMO_LECTURER_EMAIL = USERS[3].email;

type Seed = { id: string; subject: string; color: string; venue: string; start: string; end: string; daysFromToday: number[] };

const SEEDS: Seed[] = [
  { id: 'math-f4t17', subject: 'Mathematics Lecture', color: '#b8470a', venue: 'Lecture Hall A', start: '08:00', end: '10:00', daysFromToday: [-14, -7, 0, 7, 14] },
  { id: 'chem-f4t17', subject: 'Chemistry Lecture', color: '#0b7285', venue: 'Lecture Hall B', start: '10:00', end: '12:00', daysFromToday: [-11, -4, 0, 3, 10] },
  { id: 'eng-f4t17', subject: 'English Lecture', color: '#495867', venue: 'Tutorial Room 3', start: '14:00', end: '15:00', daysFromToday: [-9, -2, 5, 12] },
];

// Three ready-made classrooms with lectures around today, so there is always something to try.
export function seedClassrooms(today: Date): Classroom[] {
  // The phone preview starts with the hall already set, so check-in works straight away.
  const hall = CONFIG.simulateLocation ? SIMULATED_SPOT : null;
  return SEEDS.map((seed) => ({
    id: seed.id,
    subject: seed.subject,
    className: 'F4T17',
    color: seed.color,
    lecturerId: 'L001',
    lecturerName: 'Demo Lecturer',
    secret: `${seed.id.replace(/-/g, '')}demo`,
    hall,
    rev: 1,
    studentIds: STUDENTS.map((student) => student.id),
    lectures: seed.daysFromToday.map((days, index) => ({
      id: `${seed.id}-${index + 1}`,
      date: dateKey(addDays(today, days)),
      start: seed.start,
      end: seed.end,
      venue: seed.venue,
    })),
  }));
}

// Made-up history for the lectures before today, so the screens show all four colours.
export function sampleRecords(classrooms: Classroom[], today: Date): AttendanceRecord[] {
  const pattern: AttendanceStatus[] = ['present', 'absent', 'present', 'mc', 'present', 'pending', 'present', 'present'];
  const todayKey = dateKey(today);
  const records: AttendanceRecord[] = [];
  let pastLectures = 0;
  for (const classroom of classrooms) {
    for (const lecture of classroom.lectures) {
      if (lecture.date >= todayKey) continue;
      classroom.studentIds.forEach((studentId, index) => {
        const status = pattern[(pastLectures + 2 * index) % pattern.length];
        records.push({ studentId, lectureId: lecture.id, status, note: 'Sample data' });
      });
      pastLectures++;
    }
  }
  return records;
}
