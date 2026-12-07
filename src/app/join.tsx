// Opened from a classroom link. Works before signing in, so the link is never lost.
import { router, useLocalSearchParams } from 'expo-router';

import { backend } from '@/backend';
import { ClassroomBox } from '@/components/lecture-box';
import { Button, Card, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import type { Classroom } from '@/data/types';
import { sortedLectures } from '@/logic/classroom';
import { googleSignInReady } from '@/logic/google-sign-in';
import { formatDate } from '@/logic/dates';
import { openClassroom } from '@/logic/navigation';
import { decodeClassroom } from '@/logic/share-link';

export default function JoinScreen() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const classroom = c ? decodeClassroom(c) : null;

  if (!classroom) {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Notice tone="error">This link is not valid, or part of it was cut off. Ask your lecturer to share it again.</Notice>
        <Button title="Go to MatrixSpace" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const lectures = sortedLectures(classroom);

  return (
    <Screen>
      <Title>Join this classroom?</Title>
      <ClassroomBox classroom={classroom} />
      <Card>
        <Muted>
          {lectures.length === 0
            ? 'No lectures have been added yet.'
            : `Lectures: ${formatDate(lectures[0].date)} to ${formatDate(lectures[lectures.length - 1].date)}`}
        </Muted>
        <Muted>Lecture hall location: {classroom.hall ? 'set' : 'not set yet'}</Muted>
        {CONFIG.showTestTools && <Muted>Demo: the details come from the link and are not checked.</Muted>}
      </Card>
      <Actions classroom={classroom} code={c ?? ''} />
    </Screen>
  );
}

// What the person can do depends on who is signed in.
function Actions({ classroom, code }: { classroom: Classroom; code: string }) {
  const { user, data, joinClassroom, setPendingJoin } = useApp();
  const local = data.classrooms.find((c) => c.id === classroom.id);
  const open = () => {
    setPendingJoin(null); // the link has been used: nothing left to come back to
    openClassroom(classroom.id);
  };

  if (!user) {
    // Remember the link: after signing in, the Classes screen brings the person back here.
    const signIn = () => {
      setPendingJoin(code);
      router.push(backend.ready || googleSignInReady() ? '/welcome' : '/login');
    };
    return (
      <>
        <Notice tone="info">Sign in first. You will come back here to join.</Notice>
        <Button title="Sign in" onPress={signIn} />
      </>
    );
  }

  if (user.role === 'lecturer') {
    if (user.id !== classroom.lecturerId) {
      return <Notice tone="warn">Lecturer accounts cannot join a classroom. Sign in as a student to join.</Notice>;
    }
    return (
      <>
        <Notice tone="info">This is your classroom.</Notice>
        {local && <Button title="Open classroom" onPress={open} />}
      </>
    );
  }

  const joined = local?.studentIds.includes(user.id) ?? false;
  const linkIsNewer = local !== undefined && classroom.rev > local.rev;

  if (joined && !linkIsNewer) {
    return (
      <>
        <Notice tone="ok">You have already joined this classroom.</Notice>
        <Button title="Open classroom" onPress={open} />
      </>
    );
  }

  const join = () => {
    joinClassroom(classroom, user.id);
    open();
  };
  if (joined) {
    return (
      <>
        <Notice tone="info">This link has newer lectures or hall location than the one you have.</Notice>
        <Button title="Update classroom" onPress={join} />
      </>
    );
  }
  return <Button title="Join classroom" onPress={join} />;
}
