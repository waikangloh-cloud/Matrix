// Home: today's lectures and the person's classrooms.
import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';

import { ClassroomBox, LectureBox, Tag } from '@/components/lecture-box';
import { SyncNotice } from '@/components/sync-notice';
import { Button, Card, Field, Muted, Notice, Screen, StatusBadge, Title } from '@/components/ui';
import { useApp } from '@/data/store';
import { useNow } from '@/hooks/use-now';
import { studentsOf } from '@/logic/classroom';
import { byTime, dateKey, isClassNow } from '@/logic/dates';
import { statusOf } from '@/logic/records';
import { lectureReport, recentlyEnded, reportSummary } from '@/logic/report';
import { linkCodeFrom, parseLinkCode } from '@/logic/share-link';

export default function ClassesScreen() {
  const { user, data, people, pendingJoin, setPendingJoin } = useApp();
  const now = new Date(useNow(15_000));
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  // A classroom link was opened before signing in: now that the person is in, go back to it.
  // The join screen may still be open underneath, so go back to it if it is, or open it if not.
  useEffect(() => {
    if (user && pendingJoin) {
      setPendingJoin(null);
      router.dismissTo({ pathname: '/join', params: { c: pendingJoin } });
    }
  }, [user, pendingJoin, setPendingJoin]);

  if (!user) return null;
  const isStudent = user.role === 'student';
  const today = dateKey(now);

  // Students see the classrooms they joined; lecturers see the ones they made.
  const mine = data.classrooms.filter((c) => (isStudent ? c.studentIds.includes(user.id) : c.lecturerId === user.id));
  const todays = mine
    .flatMap((classroom) => classroom.lectures.filter((l) => l.date === today).map((lecture) => ({ classroom, lecture })))
    .sort((a, b) => byTime(a.lecture, b.lecture));
  // The next lecture of each classroom after today: a weekly lecture is always there for next week.
  const upcoming = mine
    .flatMap((classroom) => {
      const next = classroom.lectures.filter((l) => l.date > today).sort(byTime)[0];
      return next ? [{ classroom, lecture: next }] : [];
    })
    .sort((a, b) => byTime(a.lecture, b.lecture))
    .slice(0, 3);
  // A lecturer's reports: the lectures that ended in the last two weeks.
  const reports = isStudent ? [] : recentlyEnded(mine, now);

  const openLecture = (lectureId: string) =>
    isStudent
      ? router.push({ pathname: '/check-in/[lectureId]', params: { lectureId } })
      : router.push({ pathname: '/session/[lectureId]', params: { lectureId } });

  // For students who cannot tap a link, for example in the Android app: paste it here.
  function joinFromPaste() {
    const code = linkCodeFrom(pasted);
    if (!code || !parseLinkCode(code)) {
      setProblem('That is not a MatrixSpace classroom link. Copy the whole link from your lecturer.');
      return;
    }
    setProblem(null);
    setPasted('');
    router.push({ pathname: '/join', params: { c: code } });
  }

  return (
    <Screen>
      <Title>Hi, {user.name}</Title>
      <SyncNotice />

      <Title>Today</Title>
      {todays.length === 0 && <Muted>No lectures today.</Muted>}
      {todays.map(({ classroom, lecture }) => {
        const status = isStudent ? statusOf(data.records, user.id, lecture, now, data.sessions[lecture.id]).status : null;
        const isOpen = !isStudent && data.sessions[lecture.id] === 'open';
        const ongoing = isClassNow(lecture, now);
        return (
          <Fragment key={lecture.id}>
            <LectureBox classroom={classroom} lecture={lecture} onPress={() => openLecture(lecture.id)}>
              {ongoing && <Tag text="Now" />}
              {isOpen && <Tag text="Attendance open" />}
              {status && <StatusBadge status={status} />}
            </LectureBox>
            {/* A student who has already sent attendance (or was decided on) has nothing left to send. */}
            {ongoing && (!isStudent || status === null) && (
              <Button title={isStudent ? 'Send attendance now' : 'Take attendance now'} onPress={() => openLecture(lecture.id)} />
            )}
          </Fragment>
        );
      })}

      {upcoming.length > 0 && <Title>Coming up</Title>}
      {upcoming.map(({ classroom, lecture }) => (
        <LectureBox key={lecture.id} classroom={classroom} lecture={lecture} onPress={() => openLecture(lecture.id)} />
      ))}

      {reports.length > 0 && <Title>Latest reports</Title>}
      {reports.map(({ classroom, lecture }) => {
        const report = lectureReport(studentsOf(classroom, people), data.records, lecture, now, data.sessions[lecture.id]);
        return (
          <LectureBox
            key={lecture.id}
            classroom={classroom}
            lecture={lecture}
            onPress={() => router.push({ pathname: '/report/[lectureId]', params: { lectureId: lecture.id } })}>
            <Tag text={reportSummary(report)} />
          </LectureBox>
        );
      })}
      {reports.length > 0 && <Muted>Tap a report to see who joined but did not check in.</Muted>}

      <Title>My classrooms</Title>
      {mine.length === 0 && (
        <Muted>
          {isStudent
            ? 'You have not joined a classroom yet. Open the link from your lecturer, or paste it below.'
            : 'You have no classrooms yet. Create one for each subject you teach.'}
        </Muted>
      )}
      {mine.map((classroom) => (
        <ClassroomBox
          key={classroom.id}
          classroom={classroom}
          onPress={() => router.push({ pathname: '/classroom/[id]', params: { id: classroom.id } })}
        />
      ))}

      {isStudent ? (
        <Card>
          <Title>Join a classroom</Title>
          <Muted>Your lecturer shares a link for each classroom. Tap it, or paste it here.</Muted>
          <Field
            label="Classroom link"
            value={pasted}
            onChangeText={setPasted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {problem && <Notice tone="error">{problem}</Notice>}
          <Button title="Join" onPress={joinFromPaste} disabled={!pasted.trim()} />
        </Card>
      ) : (
        <Button title="New classroom" onPress={() => router.push('/classroom/new')} />
      )}
    </Screen>
  );
}
