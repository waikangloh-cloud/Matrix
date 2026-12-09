// Helpers for classrooms and their lectures.
import type { Classroom, Lecture, User } from '@/data/types';

import { addDays, byTime, dateKey, fromKey, isDateKey, isTime } from './dates';

export const MAX_LECTURES = 60; // per classroom (keeps the share link a sensible length)

// The colours a lecturer can give a classroom.
export const CLASS_COLORS = [
  { name: 'Orange', value: '#b8470a' },
  { name: 'Teal', value: '#0b7285' },
  { name: 'Purple', value: '#6741d9' },
  { name: 'Pink', value: '#a61e4d' },
  { name: 'Slate', value: '#495867' },
];

// "Mathematics Lecture – F4T17"
export const classTitle = (classroom: Pick<Classroom, 'subject' | 'className'>) =>
  `${classroom.subject} – ${classroom.className}`;

// Finds a lecture, and the classroom it belongs to, from the lecture's id.
export function findLecture(classrooms: Classroom[], lectureId: string) {
  for (const classroom of classrooms) {
    const lecture = classroom.lectures.find((l) => l.id === lectureId);
    if (lecture) return { classroom, lecture };
  }
  return null;
}

// Demo only: this is not a secure random number.
function randomText(length: number) {
  const letters = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let text = '';
  for (let i = 0; i < length; i++) text += letters[Math.floor(Math.random() * letters.length)];
  return text;
}

export const newClassroomId = () => randomText(8);
export const makeSecret = () => randomText(12);

// Lecture ids end with a number: "k3j9x2ab-4" is lecture 4 of that classroom.
export const lectureNumber = (lectureId: string) => Number(lectureId.slice(lectureId.lastIndexOf('-') + 1));

// The highest lecture number in a list of lectures (0 when there are none).
export const highestNumber = (lectures: Lecture[]) => Math.max(0, ...lectures.map((l) => lectureNumber(l.id)));

// A number is never used twice, even after a lecture is removed: online, the attendance of lecture 4 is
// kept under that number, so a new "lecture 4" would inherit the old one's attendance. `seq` remembers
// the highest number used.
export function nextLectureNumber(classroom: Classroom) {
  return Math.max(classroom.seq ?? 0, highestNumber(classroom.lectures)) + 1;
}

export type LectureForm = { date: string; start: string; end: string; venue: string; weeks: number };

// Returns what is wrong with the "add lectures" form, or null if it is fine.
export function checkLectureForm(classroom: Classroom, form: LectureForm) {
  if (!isDateKey(form.date)) return 'Pick a date.';
  if (!isTime(form.start) || !isTime(form.end)) return 'Write the times like 08:00.';
  if (form.end <= form.start) return 'The end time must be after the start time.';
  if (!form.venue.trim()) return 'Write where the lecture is.';
  if (form.venue.trim().length > 60) return 'The venue name is too long.';
  if (!Number.isInteger(form.weeks) || form.weeks < 1 || form.weeks > 16) return 'Weeks must be from 1 to 16.';
  if (classroom.lectures.length + form.weeks > MAX_LECTURES) return `A classroom can have up to ${MAX_LECTURES} lectures.`;
  return null;
}

// One lecture for each week, all at the same time and place.
export function makeLectures(classroom: Classroom, form: LectureForm): Lecture[] {
  const first = nextLectureNumber(classroom);
  return Array.from({ length: form.weeks }, (_, week) => ({
    id: `${classroom.id}-${first + week}`,
    date: dateKey(addDays(fromKey(form.date), week * 7)),
    start: form.start,
    end: form.end,
    venue: form.venue.trim(),
  }));
}

export function sortedLectures(classroom: Classroom) {
  return [...classroom.lectures].sort(byTime);
}

// The classroom's students, in name order. Unknown ids are skipped.
export function studentsOf(classroom: Classroom, users: User[]) {
  return classroom.studentIds
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => u !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
}
