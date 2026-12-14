// Lecturer: the report for one lecture. Which students joined the classroom but did not give attendance, and who did.
// It is worked out from the same attendance the other screens use, so it is ready as soon as the lecture is over.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HomeLink } from '@/components/home-link';
import { LectureBox, Tag } from '@/components/lecture-box';
import { Body, Button, Card, Muted, Notice, Screen, StatusTiles, Title, type Message } from '@/components/ui';
import { STATUS_STYLE } from '@/constants/colors';
import { useApp } from '@/data/store';
import { useLiveLecture } from '@/hooks/use-live-lecture';
import { useNow } from '@/hooks/use-now';
import { findLecture, studentsOf } from '@/logic/classroom';
import { personTag } from '@/logic/people';
import { lectureReport, reportText, type LectureReport, type ReportRow } from '@/logic/report';
import { shareText } from '@/logic/share-text';

const PHASE_TAG = { upcoming: 'Not started', ongoing: 'Ongoing', ended: 'Ended' } as const;

export default function ReportScreen() {
  const { lectureId } = useLocalSearchParams<{ lectureId: string }>();
  const { user, data, people } = useApp();
  const now = new Date(useNow(15_000));
  const [message, setMessage] = useState<Message | null>(null);
  useLiveLecture(lectureId, true, 8000); // an online classroom: fetch the latest check-ins

  const found = findLecture(data.classrooms, lectureId);
  if (!user || !found || found.classroom.lecturerId !== user.id) {
    return (
      <Screen>
        <Body>Lecture not found.</Body>
      </Screen>
    );
  }

  const { classroom, lecture } = found;
  const session = data.sessions[lecture.id];
  const report = lectureReport(studentsOf(classroom, people), data.records, lecture, now, session);

  async function share() {
    const outcome = await shareText(reportText(classroom, lecture, report));
    if (outcome === 'copied') setMessage({ tone: 'ok', text: 'Report copied. Paste it where you want to send it.' });
    else if (outcome === 'shared') setMessage({ tone: 'ok', text: 'Report shared.' });
    else if (outcome === 'failed') setMessage({ tone: 'warn', text: 'Could not share the report from here.' });
    else setMessage(null);
  }

  return (
    <Screen>
      <HomeLink />
      <LectureBox classroom={classroom} lecture={lecture}>
        <Tag text={PHASE_TAG[report.phase]} />
      </LectureBox>

      <Status report={report} open={session === 'open'} />

      <Title>
        {report.total} {report.total === 1 ? 'student' : 'students'} joined
      </Title>
      {report.total === 0 && <Muted>Students who join from your link are listed here.</Muted>}
      <StatusTiles counts={report.counts} />
      {report.rate !== null && <Muted>Attendance rate for this lecture: {report.rate}%</Muted>}

      <Students title="Did not check in" rows={report.missed} accent={STATUS_STYLE.absent.color} />
      <Students title="Checked in, but rejected" rows={report.rejected} accent={STATUS_STYLE.absent.color} />
      <Students
        title="Waiting for you to approve"
        rows={report.pending}
        accent={STATUS_STYLE.pending.color}
        hint="Open the attendance page to approve or reject them."
      />
      <Students title="Not checked in yet" rows={report.waiting} />
      <Names title="MC" rows={report.mc} />
      <Names title="Present" rows={report.present} />

      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button title="Share report" onPress={() => void share()} />
      <Button
        variant="secondary"
        title="Open attendance page"
        onPress={() => router.push({ pathname: '/session/[lectureId]', params: { lectureId: lecture.id } })}
      />
    </Screen>
  );
}

// What the clock and the attendance say about this report: is it final?
function Status({ report, open }: { report: LectureReport; open: boolean }) {
  if (report.phase === 'upcoming') {
    return <Notice tone="info">This lecture has not started yet. The report fills in as students check in.</Notice>;
  }
  if (report.phase === 'ongoing') {
    return (
      <Notice tone="info">
        This lecture is on now. Students who have not checked in yet are listed as not checked in yet. They count as absent when
        attendance ends or the lecture ends.
      </Notice>
    );
  }
  if (!report.taken) {
    return (
      <Notice tone="warn">
        Attendance was not started for this lecture, so everyone who joined counts as absent. If the lecture did not take place, remove it
        on the attendance page.
      </Notice>
    );
  }
  if (open) {
    return (
      <Notice tone="warn">
        The lecture is over, but attendance is still open, so a student can still check in and leave the list. Open the attendance page to end it.
      </Notice>
    );
  }
  return <Notice tone="ok">The lecture is over and attendance has ended. This report is final.</Notice>;
}

// Students who need a look: one box each.
function Students({ title, rows, accent, hint }: { title: string; rows: ReportRow[]; accent?: string; hint?: string }) {
  if (rows.length === 0) return null;
  return (
    <>
      <Title>
        {title} ({rows.length})
      </Title>
      {hint && <Muted>{hint}</Muted>}
      {rows.map(({ student, note }) => (
        <Card key={student.id} accent={accent}>
          <Body>{student.name}</Body>
          <Muted>
            {personTag(student)}
            {student.className ? ` · ${student.className}` : ''}
          </Muted>
          {note && <Muted>{note}</Muted>}
        </Card>
      ))}
    </>
  );
}

// Students who are fine: all in one box.
function Names({ title, rows }: { title: string; rows: ReportRow[] }) {
  if (rows.length === 0) return null;
  return (
    <>
      <Title>
        {title} ({rows.length})
      </Title>
      <Card>
        {rows.map(({ student }) => (
          <Body key={student.id}>
            {student.name} ({personTag(student)})
          </Body>
        ))}
      </Card>
    </>
  );
}
