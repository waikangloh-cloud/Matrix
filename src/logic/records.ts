import type { AttendanceRecord, AttendanceStatus, Lecture, SessionState } from '@/data/types';

import { addDays, dateKey, fromKey, hasEnded } from './dates';

export function findRecord(records: AttendanceRecord[], studentId: string, lectureId: string) {
  return records.find((r) => r.studentId === studentId && r.lectureId === lectureId);
}

// Adds a record, replacing any older one for the same student and lecture.
export function saveRecord(records: AttendanceRecord[], record: AttendanceRecord) {
  const old = findRecord(records, record.studentId, record.lectureId);
  return [...records.filter((r) => r !== old), record];
}

// Everyone without a record becomes absent.
export function markAbsentees(records: AttendanceRecord[], studentIds: string[], lectureId: string) {
  let updated = records;
  for (const studentId of studentIds) {
    if (!findRecord(updated, studentId, lectureId)) {
      updated = saveRecord(updated, { studentId, lectureId, status: 'absent', note: 'Did not check in' });
    }
  }
  return updated;
}

// What a student's box for one lecture shows. A record always wins. With no record yet there
// is nothing to show while the lecture is still to come or on and attendance has not ended. Once
// attendance has ended, or the lecture's time is over (even if the lecturer forgot to end
// attendance), the student is absent: the app logs absentees by itself, so the report is ready
// when the lecture is over. A student who checks in later (attendance still open) is present again.
export function statusOf(records: AttendanceRecord[], studentId: string, lecture: Lecture, now: Date, session?: SessionState) {
  const record = findRecord(records, studentId, lecture.id);
  if (record) return { status: record.status as AttendanceStatus | null, note: record.note };
  const over = session === 'closed' || hasEnded(lecture, now);
  if (over) return { status: 'absent' as AttendanceStatus | null, note: 'No attendance was recorded' };
  return { status: null as AttendanceStatus | null, note: undefined };
}

// An MC turns the lectures on those days blue. Lectures already marked present stay present.
export function applyMc(records: AttendanceRecord[], lectures: Lecture[], studentId: string, startDate: string, days: number) {
  const first = startDate;
  const last = dateKey(addDays(fromKey(startDate), days - 1));
  let updated = records;
  let count = 0;
  for (const lecture of lectures) {
    if (lecture.date < first || lecture.date > last) continue;
    if (findRecord(updated, studentId, lecture.id)?.status === 'present') continue;
    updated = saveRecord(updated, { studentId, lectureId: lecture.id, status: 'mc', note: 'MC submitted' });
    count++;
  }
  return { records: updated, count };
}

// Attendance rate = present / (present + absent). MC and pending are not counted.
export function summarise(items: { status: AttendanceStatus }[]) {
  const counts: Record<AttendanceStatus, number> = { present: 0, pending: 0, absent: 0, mc: 0 };
  for (const item of items) counts[item.status]++;
  const counted = counts.present + counts.absent;
  return { counts, rate: counted === 0 ? null : Math.round((counts.present / counted) * 100) };
}
