// Lecturer: show the changing code, watch check-ins, verify pending ones.
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { LectureBox } from '@/components/lecture-box';
import { SetHallButton } from '@/components/set-hall-button';
import { Body, Button, Card, Muted, Notice, Row, Screen, StatusBadge, Title } from '@/components/ui';
import { useColors } from '@/constants/colors';
import { CONFIG } from '@/constants/config';
import { LECTURES, STUDENTS } from '@/data/sample-data';
import { sessionKey, useApp } from '@/data/store';
import { useNow } from '@/hooks/use-now';
import { codeFor, secondsLeft } from '@/logic/attendance-code';
import { dateKey } from '@/logic/dates';
import { findRecord } from '@/logic/records';

export default function SessionScreen() {
  const { lectureId } = useLocalSearchParams<{ lectureId: string }>();
  const { data, addRecord, openSession, closeSession } = useApp();
  const colors = useColors();
  const now = useNow(500);

  const lecture = LECTURES.find((l) => l.id === lectureId);
  if (!lecture) {
    return (
      <Screen>
        <Body>Class not found.</Body>
      </Screen>
    );
  }

  const today = dateKey(new Date(now));
  const session = data.sessions[sessionKey(lecture.id, today)];
  const blocked = data.blocked.filter((b) => b.lectureId === lecture.id && b.date === today);

  return (
    <Screen>
      <LectureBox lecture={lecture} />

      <Card>
        <Body>Lecture hall location: {data.hall ? 'set' : 'not set'}</Body>
        <Muted>
          Stand in the hall and save it. Students must be within {CONFIG.hallRadiusMeters} m. If it is not set, check-ins
          wait for your approval.
        </Muted>
        <SetHallButton />
      </Card>

      {session === 'open' ? (
        <Card>
          <Muted>Show this code to the class</Muted>
          <Text style={[styles.code, { color: colors.text }]}>{codeFor(lecture.id, now)}</Text>
          <Muted>New code in {secondsLeft(now)} s</Muted>
          <Button variant="danger" title="End attendance" onPress={() => closeSession(lecture.id, today)} />
        </Card>
      ) : (
        <Button
          title={session === 'closed' ? 'Reopen attendance' : 'Start attendance'}
          onPress={() => openSession(lecture.id, today)}
        />
      )}

      <Title>Students today</Title>
      {STUDENTS.map((student) => {
        const record = findRecord(data.records, student.id, lecture.id, today);
        return (
          <Card key={student.id}>
            <Body>
              {student.name} ({student.id})
            </Body>
            {record ? <StatusBadge status={record.status} /> : <Muted>Not checked in yet</Muted>}
            {record?.note && <Muted>{record.note}</Muted>}
            {record?.status === 'pending' && (
              <Row>
                <Button title="Approve" onPress={() => addRecord({ ...record, status: 'present', note: 'Approved by lecturer' })} />
                <Button
                  variant="danger"
                  title="Reject"
                  onPress={() => addRecord({ ...record, status: 'absent', note: 'Rejected by lecturer' })}
                />
              </Row>
            )}
          </Card>
        );
      })}

      {blocked.length > 0 && <Title>Blocked attempts</Title>}
      {blocked.map((attempt, index) => (
        <Notice key={index} tone="error">
          {attempt.time} · {attempt.studentId}: {attempt.reason}
        </Notice>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 52, fontWeight: '800', letterSpacing: 6, textAlign: 'center' },
});
