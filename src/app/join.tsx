// Opened from a classroom link. Works before signing in, so the link is never lost.
// Two kinds of link (see logic/share-link.ts): a short one that holds the id of a classroom saved online, and an
// older one that holds the whole classroom.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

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
import { previewClassroom, type ClassroomResult } from '@/logic/online-classrooms';
import { parseLinkCode } from '@/logic/share-link';

export default function JoinScreen() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const link = c ? parseLinkCode(c) : null;

  if (!link) {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Notice tone="error">This link is not valid, or part of it was cut off. Ask your lecturer to share it again.</Notice>
        <Button title="Go to MatrixSpace" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  if (link.kind === 'embedded') return <EmbeddedJoin classroom={link.classroom} code={c ?? ''} />;
  return <OnlineJoin id={link.id} code={c ?? ''} />;
}

// What is in the classroom, for the person deciding whether to join.
function Summary({ classroom, note }: { classroom: Classroom; note?: string }) {
  const lectures = sortedLectures(classroom);
  return (
    <>
      <ClassroomBox classroom={classroom} />
      <Card>
        <Muted>
          {lectures.length === 0
            ? 'No lectures have been added yet.'
            : `Lectures: ${formatDate(lectures[0].date)} to ${formatDate(lectures[lectures.length - 1].date)}`}
        </Muted>
        <Muted>Lecture hall location: {classroom.hall ? 'set' : 'not set yet'}</Muted>
        {note && <Muted>{note}</Muted>}
      </Card>
    </>
  );
}

// Remember the link: after signing in, the Classes screen brings the person back here.
function signInThenCome(code: string, setPendingJoin: (code: string | null) => void) {
  setPendingJoin(code);
  router.push(backend.ready || googleSignInReady() ? '/welcome' : '/login');
}

// ---- A short link: the classroom is on the server ----

function OnlineJoin({ id, code }: { id: string; code: string }) {
  const { user, setPendingJoin } = useApp();

  if (!user) {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Notice tone="info">Sign in or register first. You will come back here to join.</Notice>
        <Button title="Sign in" onPress={() => signInThenCome(code, setPendingJoin)} />
      </Screen>
    );
  }
  if (user.source !== 'online') {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Notice tone="warn">
          This classroom is saved online, so it needs a MatrixSpace account made with a matric no. or lecturer code. Sign out, then
          register with yours.
        </Notice>
      </Screen>
    );
  }
  return <OnlineClassroom id={id} />;
}

function OnlineClassroom({ id }: { id: string }) {
  const { user, data, joinOnline, setPendingJoin } = useApp();
  const [found, setFound] = useState<ClassroomResult | null>(null);
  const [tries, setTries] = useState(0);
  const [joining, setJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Ask the server what this classroom is. (Again when the person taps "Try again".)
  useEffect(() => {
    let cancelled = false;
    previewClassroom(backend, id).then((result) => {
      if (!cancelled) setFound(result);
    });
    return () => {
      cancelled = true;
    };
  }, [id, tries]);

  if (!user) return null;

  if (!found) {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Muted>Looking for the classroom…</Muted>
      </Screen>
    );
  }
  if (!found.ok) {
    return (
      <Screen>
        <Title>Classroom link</Title>
        <Notice tone="error">{found.message}</Notice>
        <Button
          title="Try again"
          onPress={() => {
            setFound(null);
            setTries(tries + 1);
          }}
        />
        <Button variant="secondary" title="Go to MatrixSpace" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const classroom = found.classroom;
  const local = data.classrooms.find((c) => c.id === classroom.id);
  const open = () => {
    setPendingJoin(null); // the link has been used: nothing left to come back to
    openClassroom(classroom.id);
  };

  let actions;
  if (user.role === 'lecturer') {
    actions =
      user.id === classroom.lecturerId ? (
        <>
          <Notice tone="info">This is your classroom.</Notice>
          {local && <Button title="Open classroom" onPress={open} />}
        </>
      ) : (
        <Notice tone="warn">Lecturer accounts cannot join a classroom. Sign in as a student to join.</Notice>
      );
  } else if (local?.studentIds.includes(user.id)) {
    actions = (
      <>
        <Notice tone="ok">You have already joined this classroom.</Notice>
        <Button title="Open classroom" onPress={open} />
      </>
    );
  } else {
    const join = async () => {
      setJoining(true);
      setProblem(null);
      const result = await joinOnline(classroom.id);
      setJoining(false);
      if (result.ok) open();
      else setProblem(result.message);
    };
    actions = (
      <>
        {problem && <Notice tone="error">{problem}</Notice>}
        <Button title="Join classroom" onPress={join} loading={joining} disabled={joining} />
      </>
    );
  }

  return (
    <Screen>
      <Title>{user.role === 'student' && !local?.studentIds.includes(user.id) ? 'Join this classroom?' : 'Classroom'}</Title>
      <Summary classroom={classroom} />
      {actions}
    </Screen>
  );
}

// ---- An older link: the whole classroom is inside the link ----

function EmbeddedJoin({ classroom, code }: { classroom: Classroom; code: string }) {
  return (
    <Screen>
      <Title>Join this classroom?</Title>
      <Summary classroom={classroom} note={CONFIG.showTestTools ? 'Demo: the details come from the link and are not checked.' : undefined} />
      <EmbeddedActions classroom={classroom} code={code} />
    </Screen>
  );
}

// What the person can do depends on who is signed in.
function EmbeddedActions({ classroom, code }: { classroom: Classroom; code: string }) {
  const { user, data, joinClassroom, setPendingJoin } = useApp();
  const local = data.classrooms.find((c) => c.id === classroom.id);
  const open = () => {
    setPendingJoin(null); // the link has been used: nothing left to come back to
    openClassroom(classroom.id);
  };

  if (!user) {
    return (
      <>
        <Notice tone="info">Sign in first. You will come back here to join.</Notice>
        <Button title="Sign in" onPress={() => signInThenCome(code, setPendingJoin)} />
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
