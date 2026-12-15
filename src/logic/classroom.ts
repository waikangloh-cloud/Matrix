// Helpers for classrooms and their lectures.
import type { Classroom, Lecture, User } from '@/data/types';

import { addDays, byTime, dateKey, formatDate, fromKey, hasEnded, isClassNow, isDateKey, isTime, weekdayName } from './dates';

export const MAX_LECTURES = 60; // per classroom (keeps the share link a sensible length)
export const DEFAULT_WEEKS = 14; // a lecture repeats every week for a semester, unless the lecturer changes it
export const MAX_WEEKS = 20;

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

// Two lectures clash when they are on the same day and their times overlap.
const clash = (a: Lecture, b: Lecture) => a.date === b.date && a.start < b.end && b.start < a.end;

// Returns what is wrong with the "add lectures" form, or null if it is fine.
export function checkLectureForm(classroom: Classroom, form: LectureForm) {
  if (!isDateKey(form.date)) return 'Pick a date.';
  if (!isTime(form.start) || !isTime(form.end)) return 'Write the times like 08:00.';
  if (form.end <= form.start) return 'The end time must be after the start time.';
  if (!form.venue.trim()) return 'Write where the lecture is.';
  if (form.venue.trim().length > 60) return 'The venue name is too long.';
  if (!Number.isInteger(form.weeks) || form.weeks < 1 || form.weeks > MAX_WEEKS) return `Weeks must be from 1 to ${MAX_WEEKS}.`;
  if (classroom.lectures.length + form.weeks > MAX_LECTURES) return `A classroom can have up to ${MAX_LECTURES} lectures.`;
  // Tapping "Add" twice, or adding the same weekly lecture again, must not make every lecture twice.
  for (const added of makeLectures(classroom, form)) {
    const old = classroom.lectures.find((lecture) => clash(lecture, added));
    if (old) return `${formatDate(old.date)} already has a lecture from ${old.start} to ${old.end}. Pick another day or time, or remove that lecture first.`;
  }
  return null;
}

// The lectures the form will make, in words: "Every Monday 14:00 – 16:00, from Mon Dec 14 to Mon Mar 15"
// (or "Mon Dec 14, 14:00 – 16:00" for one lecture). Null while the day or the times are not filled in properly.
export function scheduleSummary(form: Pick<LectureForm, 'date' | 'start' | 'end' | 'weeks'>) {
  if (!isDateKey(form.date) || !isTime(form.start) || !isTime(form.end) || form.end <= form.start) return null;
  const weeks = Math.max(1, Math.floor(form.weeks) || 1);
  const when = `${form.start} – ${form.end}`;
  if (weeks === 1) return `${formatDate(form.date)}, ${when}`;
  const last = dateKey(addDays(fromKey(form.date), (weeks - 1) * 7));
  return `Every ${weekdayName(form.date)} ${when}, from ${formatDate(form.date)} to ${formatDate(last)}`;
}

// A classroom's lectures in three groups: on now, coming up (soonest first) and past (newest first). The lecture
// that is on this week is then always at the top, however many weeks the classroom has.
export function splitSchedule(lectures: Lecture[], now: Date) {
  const sorted = [...lectures].sort(byTime);
  return {
    ongoing: sorted.filter((lecture) => isClassNow(lecture, now)),
    upcoming: sorted.filter((lecture) => !isClassNow(lecture, now) && !hasEnded(lecture, now)),
    past: sorted.filter((lecture) => hasEnded(lecture, now)).reverse(),
  };
}

// A lecture and the ones that repeat it on later weeks (same weekday, times and venue), oldest first. A weekly
// lecture is saved as one lecture per week, so this is how a wrong one is removed in one go.
export function seriesFrom(lectures: Lecture[], lecture: Lecture) {
  const weekday = weekdayName(lecture.date);
  return lectures
    .filter(
      (other) =>
        other.date >= lecture.date &&
        other.start === lecture.start &&
        other.end === lecture.end &&
        other.venue === lecture.venue &&
        weekdayName(other.date) === weekday,
    )
    .sort(byTime);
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
