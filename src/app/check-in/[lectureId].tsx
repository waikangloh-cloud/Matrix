// Student: enter the class code and send attendance.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { LectureBox } from '@/components/lecture-box';
import { Body, Button, Card, Field, Muted, Notice, Screen, StatusBadge, type Message } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { LECTURES } from '@/data/sample-data';
import { sessionKey, useApp } from '@/data/store';
import { useNow } from '@/hooks/use-now';
import { codeFor, isCodeValid, secondsLeft } from '@/logic/attendance-code';
import { judgeCheckIn, whyCannotCheckIn } from '@/logic/check-in';
import { dateKey, formatTime, isClassNow } from '@/logic/dates';
import { getPosition } from '@/logic/get-position';
import { findRecord } from '@/logic/records';

export default function CheckInScreen() {
  const { lectureId } = useLocalSearchParams<{ lectureId: string }>();
  const { user, data, addRecord, addBlockedAttempt } = useApp();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const now = useNow(500);

  const lecture = LECTURES.find((l) => l.id === lectureId);
  if (!user || !lecture) {
    return (
      <Screen>
        <Body>Class not found.</Body>
      </Screen>
    );
  }

  const today = dateKey(new Date(now));
  const record = findRecord(data.records, user.id, lecture.id, today);
  const outsideClassTime = !CONFIG.allowCheckInAnyTime && !isClassNow(lecture, new Date(now));
  const blocker =
    whyCannotCheckIn(record?.status, data.sessions[sessionKey(lecture.id, today)]) ??
    (outsideClassTime ? 'You can only check in while this class is on.' : null);

  async function send() {
    if (!user || !lecture) return;
    const pressedAt = Date.now(); // the code is judged at the moment Send is pressed
    if (!isCodeValid(code, lecture.id, pressedAt)) {
      setMessage({ tone: 'error', text: 'That code is wrong or has expired. Check the lecturer’s screen.' });
      return;
    }

    setSending(true);
    setMessage(null);
    const position = await getPosition();
    const result = judgeCheckIn(data.hall, position, CONFIG.hallRadiusMeters);
    const entry = { studentId: user.id, lectureId: lecture.id, date: dateKey(new Date(pressedAt)) };

    if (result.accepted) {
      addRecord({ ...entry, status: result.status, note: result.message });
      setMessage({
        tone: result.status === 'present' ? 'ok' : 'warn',
        text:
          result.status === 'present'
            ? 'Attendance sent. You are marked present.'
            : `Attendance sent, waiting for your lecturer to verify. ${result.message}`,
      });
    } else {
      addBlockedAttempt({ ...entry, time: formatTime(new Date(pressedAt)), reason: result.message });
      setMessage({ tone: 'error', text: `Not sent. ${result.message}` });
    }
    setCode('');
    setSending(false);
  }

  return (
    <Screen>
      <LectureBox lecture={lecture}>{record && <StatusBadge status={record.status} />}</LectureBox>

      {blocker ? (
        !message && <Notice tone="info">{blocker}</Notice>
      ) : (
        <>
          <Field label="Class code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <Button title="Send" onPress={send} disabled={code.length !== 6} loading={sending} />
          <Muted>
            {CONFIG.simulateLocation
              ? 'Preview: your location is pretend. The phone app checks real GPS.'
              : 'Your location is checked when you press Send.'}
          </Muted>
        </>
      )}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {CONFIG.showTestTools && !blocker && (
        <Card>
          <Muted>Demo only: lets you test with one phone.</Muted>
          {showCode && (
            <Body>
              Current code: {codeFor(lecture.id, now)} ({secondsLeft(now)} s left)
            </Body>
          )}
          <Button variant="secondary" title={showCode ? 'Hide code' : 'Show current code'} onPress={() => setShowCode(!showCode)} />
        </Card>
      )}
    </Screen>
  );
}
