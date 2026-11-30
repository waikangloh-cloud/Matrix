// Dashboard: the colour-coded timetable.
import { router } from 'expo-router';
import { useState } from 'react';

import { LectureBox, Tag } from '@/components/lecture-box';
import { Chip, Muted, Row, Screen, StatusBadge, Title } from '@/components/ui';
import { LECTURES } from '@/data/sample-data';
import { sessionKey, useApp } from '@/data/store';
import { useNow } from '@/hooks/use-now';
import { dateKey, isClassNow } from '@/logic/dates';
import { findRecord } from '@/logic/records';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export default function TimetableScreen() {
  const { user, data } = useApp();
  const now = new Date(useNow(15_000));
  // Start on today, or on Monday at the weekend.
  const [day, setDay] = useState(() => {
    const today = new Date().getDay();
    return today >= 1 && today <= 5 ? today : 1;
  });

  if (!user) return null;
  const isStudent = user.role === 'student';
  const today = dateKey(now);

  return (
    <Screen>
      <Title>Hi, {user.name}</Title>
      <Row>
        {DAYS.map((name, index) => (
          <Chip key={name} label={name} selected={day === index + 1} onPress={() => setDay(index + 1)} />
        ))}
      </Row>

      {LECTURES.filter((lecture) => lecture.day === day).map((lecture) => {
        const status = isStudent ? findRecord(data.records, user.id, lecture.id, today)?.status : undefined;
        const isOpen = !isStudent && data.sessions[sessionKey(lecture.id, today)] === 'open';
        const pathname = isStudent ? '/check-in/[lectureId]' : '/session/[lectureId]';

        return (
          <LectureBox
            key={lecture.id}
            lecture={lecture}
            onPress={() => router.push({ pathname, params: { lectureId: lecture.id } })}>
            {isClassNow(lecture, now) && <Tag text="Now" />}
            {isOpen && <Tag text="Attendance open" />}
            {status && <StatusBadge status={status} />}
          </LectureBox>
        );
      })}

      <Muted>{isStudent ? 'Tap your class to send attendance.' : 'Tap a class to take attendance.'}</Muted>
    </Screen>
  );
}
