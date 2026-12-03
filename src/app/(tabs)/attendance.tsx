// Student: attendance records for every lecture that has a status.
import { Body, Card, Muted, Screen, StatusBadge, StatusTiles, Title } from '@/components/ui';
import { STATUS_STYLE } from '@/constants/colors';
import { useApp } from '@/data/store';
import type { AttendanceStatus, Classroom, Lecture } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { classTitle } from '@/logic/classroom';
import { byTime, formatDate } from '@/logic/dates';
import { statusOf, summarise } from '@/logic/records';

type Entry = { classroom: Classroom; lecture: Lecture; status: AttendanceStatus; note?: string };

export default function RecordsScreen() {
  const { user, data } = useApp();
  const now = new Date(useNow(30_000));
  if (!user) return null;

  // Lectures still to come have no status yet. Ended lectures without a record count as absent.
  const entries: Entry[] = [];
  for (const classroom of data.classrooms.filter((c) => c.studentIds.includes(user.id))) {
    for (const lecture of classroom.lectures) {
      const { status, note } = statusOf(data.records, user.id, lecture, now, data.sessions[lecture.id]);
      if (status) entries.push({ classroom, lecture, status, note });
    }
  }
  entries.sort((a, b) => byTime(b.lecture, a.lecture)); // newest first
  const { counts, rate } = summarise(entries);

  return (
    <Screen>
      <Card>
        <Title>{rate === null ? 'No rate yet' : `${rate}% attendance`}</Title>
        <Muted>Present ÷ (present + absent). MC and pending lectures are not counted.</Muted>
      </Card>

      <StatusTiles counts={counts} />

      {entries.length === 0 && <Muted>No records yet.</Muted>}
      {entries.map(({ classroom, lecture, status, note }) => (
        <Card key={lecture.id} accent={STATUS_STYLE[status].color}>
          <Body>{classTitle(classroom)}</Body>
          <Muted>
            {formatDate(lecture.date)} · {lecture.start}
          </Muted>
          <StatusBadge status={status} />
          {note && <Muted>{note}</Muted>}
        </Card>
      ))}
    </Screen>
  );
}
