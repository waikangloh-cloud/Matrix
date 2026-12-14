// The report for one lecture: who was there, and who joined the classroom but did not check in.
import type { AttendanceRecord, AttendanceStatus, Classroom, Lecture, SessionState, User } from '@/data/types';

import { classTitle } from './classroom';
import { addDays, byTime, dateKey, formatDate, hasEnded, isClassNow } from './dates';
import { personTag } from './people';
import { statusOf, summarise } from './records';

export type ReportRow = { student: User; status: AttendanceStatus | null; note?: string };

export type LectureReport = {
  phase: 'upcoming' | 'ongoing' | 'ended'; // by the clock
  taken: boolean; // attendance was started for this lecture, or somebody checked in
  total: number; // the students who joined the classroom
  counts: Record<AttendanceStatus, number>;
  rate: number | null; // present / (present + absent), as a percentage
  present: ReportRow[];
  pending: ReportRow[]; // waiting for the lecturer to approve or reject
  mc: ReportRow[];
  missed: ReportRow[]; // joined the classroom, but never gave attendance: absent
  rejected: ReportRow[]; // checked in, but the lecturer rejected it: absent
  waiting: ReportRow[]; // nothing yet, and attendance has not ended
};

const wasRejected = (row: ReportRow) => row.note?.startsWith('Rejected') === true;

// `students` are the people who joined the classroom. Everything is worked out the same way as the colours on the other
// screens (statusOf), so the report never disagrees with them.
export function lectureReport(
  students: User[],
  records: AttendanceRecord[],
  lecture: Lecture,
  now: Date,
  session?: SessionState,
): LectureReport {
  const rows: ReportRow[] = students.map((student) => ({ student, ...statusOf(records, student.id, lecture, now, session) }));
  const withStatus = (status: AttendanceStatus) => rows.filter((row) => row.status === status);
  const absent = withStatus('absent');
  const { counts, rate } = summarise(rows.flatMap((row) => (row.status ? [{ status: row.status }] : [])));
  return {
    phase: hasEnded(lecture, now) ? 'ended' : isClassNow(lecture, now) ? 'ongoing' : 'upcoming',
    taken: session !== undefined || records.some((record) => record.lectureId === lecture.id),
    total: rows.length,
    counts,
    rate,
    present: withStatus('present'),
    pending: withStatus('pending'),
    mc: withStatus('mc'),
    missed: absent.filter((row) => !wasRejected(row)),
    rejected: absent.filter(wasRejected),
    waiting: rows.filter((row) => row.status === null),
  };
}

// One line about a report, for lists: "22 present · 3 absent".
export function reportSummary(report: LectureReport) {
  if (report.total === 0) return 'No students have joined yet';
  if (report.phase === 'ended' && !report.taken) return 'Attendance was not started';
  const parts = [`${report.counts.present} present`, `${report.counts.absent} absent`];
  if (report.counts.pending > 0) parts.push(`${report.counts.pending} to approve`);
  if (report.counts.mc > 0) parts.push(`${report.counts.mc} MC`);
  if (report.waiting.length > 0) parts.push(`${report.waiting.length} not checked in yet`);
  return parts.join(' · ');
}

// The report as plain text the lecturer can send to anyone (a chat, an email).
export function reportText(classroom: Pick<Classroom, 'subject' | 'className'>, lecture: Lecture, report: LectureReport) {
  const list = (title: string, rows: ReportRow[]) =>
    rows.length === 0
      ? []
      : ['', `${title} (${rows.length}):`, ...rows.map((row, index) => `${index + 1}. ${row.student.name} (${personTag(row.student)})`)];
  const state =
    report.phase === 'upcoming'
      ? 'This lecture has not started yet.'
      : report.phase === 'ongoing'
        ? 'This lecture is still on, so this report is not final.'
        : report.taken
          ? ''
          : 'Attendance was not started for this lecture.';
  return [
    'MatrixSpace attendance report',
    classTitle(classroom),
    `${formatDate(lecture.date)} · ${lecture.start} – ${lecture.end} · ${lecture.venue}`,
    ...(state ? ['', state] : []),
    '',
    `${report.total} ${report.total === 1 ? 'student' : 'students'} joined. ${reportSummary(report)}.`,
    ...list('Did not check in', report.missed),
    ...list('Checked in, but rejected', report.rejected),
    ...list('Waiting for approval', report.pending),
    ...list('Not checked in yet', report.waiting),
    ...list('MC', report.mc),
    ...list('Present', report.present),
  ].join('\n');
}

// The lectures that ended in the last few days, newest first, for "latest reports" on the lecturer's home screen.
export function recentlyEnded(classrooms: Classroom[], now: Date, days = 14, limit = 3) {
  const since = dateKey(addDays(now, -days));
  return classrooms
    .flatMap((classroom) => classroom.lectures.map((lecture) => ({ classroom, lecture })))
    .filter(({ lecture }) => lecture.date >= since && hasEnded(lecture, now))
    .sort((a, b) => byTime(b.lecture, a.lecture))
    .slice(0, limit);
}
