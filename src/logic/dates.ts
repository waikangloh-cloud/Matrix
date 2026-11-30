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

export function formatTime(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function isClassNow(lecture: Lecture, now: Date) {
  const time = formatTime(now);
  return now.getDay() === lecture.day && time >= lecture.start && time < lecture.end;
}
