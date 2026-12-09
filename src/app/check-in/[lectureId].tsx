// Student: enter the class code and send attendance. For an online classroom the server has to accept it: the
// lecturer must have started attendance, and the student sees at once if it could not be sent.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HallTools } from '@/components/hall-tools';
import { HomeLink } from '@/components/home-link';
import { LectureBox } from '@/components/lecture-box';
import { Body, Button, Card, Field, Muted, Notice, Screen, StatusBadge, type Message } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { useLiveLecture } from '@/hooks/use-live-lecture';
import { useNow } from '@/hooks/use-now';
import { codeFor, isCodeValid, secondsLeft } from '@/logic/attendance-code';
import { judgeCheckIn, whyCannotCheckIn } from '@/logic/check-in';
import { findLecture } from '@/logic/classroom';
import { isClassNow } from '@/logic/dates';
import { getPosition } from '@/logic/get-position';
import { isOnlineClassroom } from '@/logic/online-attendance';
import { findRecord, statusOf } from '@/logic/records';

export default function CheckInScreen() {
  const { lectureId } = useLocalSearchParams<{ lectureId: string }>();
  const { user, data, sendCheckIn } = useApp();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const now = useNow(500);

  const found = findLecture(data.classrooms, lectureId);
  // An online classroom: watch the server for attendance starting, ending or being decided, until marked present.
  useLiveLecture(lectureId, !(user && findRecord(data.records, user.id, lectureId)?.status === 'present'));
  if (!user || !found || !found.classroom.studentIds.includes(user.id)) {
    return (
      <Screen>
        <Body>Lecture not found.</Body>
      </Screen>
    );
  }

  const { classroom, lecture } = found;
  const online = isOnlineClassroom(classroom);
  const studentId = user.id;
  const record = findRecord(data.records, studentId, lecture.id);
  const { status } = statusOf(data.records, studentId, lecture, new Date(now), data.sessions[lecture.id]);
  const outsideClassTime = !CONFIG.allowCheckInAnyTime && !isClassNow(lecture, new Date(now));
  const blocker =
    whyCannotCheckIn(record?.status, data.sessions[lecture.id]) ??
    (outsideClassTime ? 'You can only check in while this lecture is on.' : null);

  async function send() {
    const pressedAt = Date.now(); // the code is judged at the moment Send is pressed
    if (!isCodeValid(code, classroom.secret, lecture.id, pressedAt)) {
      setMessage({ tone: 'error', text: 'That code is wrong or has expired. Check the lecturer’s screen.' });
      return;
    }

    setSending(true);
    setMessage(null);
    const position = await getPosition();
    const result = judgeCheckIn(classroom.hall, position, CONFIG.hallRadiusMeters);

    if (result.accepted) {
      const problem = await sendCheckIn(lecture.id, { kind: 'checked', status: result.status, note: result.message });
      if (problem) {
        // Online and the server said no (or could not be reached): nothing was sent, and the code stays so it can be tried again.
        setMessage({ tone: 'error', text: `Not sent. ${problem}` });
        setSending(false);
        return;
      }
      setMessage({
        tone: result.status === 'present' ? 'ok' : 'warn',
        text:
          result.status === 'present'
            ? 'Attendance sent. You are marked present.'
            : `Attendance sent, waiting for your lecturer to verify. ${result.message}`,
      });
    } else {
      await sendCheckIn(lecture.id, { kind: 'blocked', reason: result.message }); // the lecturer sees why; the student sees it below
      setMessage({ tone: 'error', text: `Not sent. ${result.message}` });
    }
    setCode('');
    setSending(false);
  }

  return (
    <Screen>
      <HomeLink />
      <LectureBox classroom={classroom} lecture={lecture}>
        {status && <StatusBadge status={status} />}
      </LectureBox>

      {blocker ? (
        message?.tone !== 'ok' && <Notice tone="info">{blocker}</Notice>
      ) : (
        <>
          {online && data.sessions[lecture.id] !== 'open' && (
            <Notice tone="info">Your lecturer has not started attendance yet. When they do, type the code from their screen.</Notice>
          )}
          <Muted>Type the code shown on your lecturer’s slide. It changes every {CONFIG.codePeriodSeconds} seconds.</Muted>
          <Field label="Class code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <Button title="Send" onPress={send} disabled={code.length !== 6} loading={sending} />
          <Muted>
            {CONFIG.simulateLocation
              ? 'Preview: your location is pretend. The phone app checks real GPS.'
              : 'Your location is checked when you press Send.'}
          </Muted>
        </>
      )}

      {/* An old warning or error is stale once something stops the student from sending (attendance ended, already decided). */}
      {message && (message.tone === 'ok' || !blocker) && <Notice tone={message.tone}>{message.text}</Notice>}

      {CONFIG.showTestTools && !blocker && !online && (
        <Card>
          <Muted>Demo only: lets you test with one phone.</Muted>
          {showCode && (
            <Body>
              Current code: {codeFor(classroom.secret, lecture.id, now)} ({secondsLeft(now)} s left)
            </Body>
          )}
          <Button variant="secondary" title={showCode ? 'Hide code' : 'Show current code'} onPress={() => setShowCode(!showCode)} />
          <HallTools classroom={classroom} />
        </Card>
      )}
    </Screen>
  );
}
