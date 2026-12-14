import type { Lecture } from '@/data/types';

// "2026-11-30", using the phone's local time.
export function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date: Date, amount: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

// "Mon Nov 30"
export function formatDate(key: string) {
  return fromKey(key).toDateString().slice(0, 10);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "Monday", for a date written as 2026-11-30.
export const weekdayName = (key: string) => WEEKDAYS[fromKey(key).getDay()];

export function formatTime(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// True for a real date written as 2026-12-03 (and false for 2026-02-31).
export function isDateKey(text: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && dateKey(fromKey(text)) === text;
}

// True for a time written as 08:00 (24-hour clock).
export function isTime(text: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
}

function at(lecture: Lecture, time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const result = fromKey(lecture.date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

export function isClassNow(lecture: Lecture, now: Date) {
  return now >= at(lecture, lecture.start) && now < at(lecture, lecture.end);
}

export function hasEnded(lecture: Lecture, now: Date) {
  return now >= at(lecture, lecture.end);
}

// For sorting: earliest first.
export function byTime(a: Lecture, b: Lecture) {
  return a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
}
