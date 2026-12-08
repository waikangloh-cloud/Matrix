// Home: today's lectures and the person's classrooms.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { ClassroomBox, LectureBox, Tag } from '@/components/lecture-box';
import { SyncNotice } from '@/components/sync-notice';
import { Button, Card, Field, Muted, Notice, Screen, StatusBadge, Title } from '@/components/ui';
import { useApp } from '@/data/store';
import { useNow } from '@/hooks/use-now';
import { byTime, dateKey, isClassNow } from '@/logic/dates';
import { statusOf } from '@/logic/records';
import { linkCodeFrom, parseLinkCode } from '@/logic/share-link';

export default function ClassesScreen() {
  const { user, data, pendingJoin, setPendingJoin } = useApp();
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
        return (
          <LectureBox
            key={lecture.id}
            classroom={classroom}
            lecture={lecture}
            onPress={() =>
              isStudent
                ? router.push({ pathname: '/check-in/[lectureId]', params: { lectureId: lecture.id } })
                : router.push({ pathname: '/session/[lectureId]', params: { lectureId: lecture.id } })
            }>
            {isClassNow(lecture, now) && <Tag text="Now" />}
            {isOpen && <Tag text="Attendance open" />}
            {status && <StatusBadge status={status} />}
          </LectureBox>
        );
      })}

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
