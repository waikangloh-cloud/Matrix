import type { AttendanceRecord, AttendanceStatus, Lecture } from '@/data/types';

import { addDays, dateKey, fromKey } from './dates';

export function findRecord(records: AttendanceRecord[], studentId: string, lectureId: string, date: string) {
  return records.find((r) => r.studentId === studentId && r.lectureId === lectureId && r.date === date);
}

// Adds a record, replacing any older one for the same student, class and day.
export function saveRecord(records: AttendanceRecord[], record: AttendanceRecord) {
  const old = findRecord(records, record.studentId, record.lectureId, record.date);
  return [...records.filter((r) => r !== old), record];
}

// Everyone without a record becomes absent.
export function markAbsentees(records: AttendanceRecord[], studentIds: string[], lectureId: string, date: string) {
  let updated = records;
  for (const studentId of studentIds) {
    if (!findRecord(updated, studentId, lectureId, date)) {
      updated = saveRecord(updated, { studentId, lectureId, date, status: 'absent', note: 'Did not check in' });
    }
  }
  return updated;
}

// An MC turns the classes on those days blue. Classes already marked present stay present.
export function applyMc(records: AttendanceRecord[], lectures: Lecture[], studentId: string, startDate: string, days: number) {
  let updated = records;
  let count = 0;
  for (let i = 0; i < days; i++) {
    const date = addDays(fromKey(startDate), i);
    for (const lecture of lectures.filter((l) => l.day === date.getDay())) {
      const key = dateKey(date);
      if (findRecord(updated, studentId, lecture.id, key)?.status === 'present') continue;
      updated = saveRecord(updated, { studentId, lectureId: lecture.id, date: key, status: 'mc', note: 'MC submitted' });
      count++;
    }
  }
  return { records: updated, count };
}

// Attendance rate = present / (present + absent). MC and pending are not counted.
export function summarise(records: AttendanceRecord[]) {
  const counts: Record<AttendanceStatus, number> = { present: 0, pending: 0, absent: 0, mc: 0 };
  for (const record of records) counts[record.status]++;
  const counted = counts.present + counts.absent;
  return { counts, rate: counted === 0 ? null : Math.round((counts.present / counted) * 100) };
}
