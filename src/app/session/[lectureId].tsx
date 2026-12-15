// Lecturer: show the changing code, watch students' check-ins, verify pending ones.
// For an online classroom the check-ins come from the server and show up here within a few seconds.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { HomeLink } from '@/components/home-link';
import { LectureBox } from '@/components/lecture-box';
import { Body, Button, Card, Muted, Notice, Row, Screen, StatusBadge, StatusTiles, Title, type Message } from '@/components/ui';
import { useColors } from '@/constants/colors';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { useLiveLecture } from '@/hooks/use-live-lecture';
import { useNow } from '@/hooks/use-now';
import { codeFor, secondsLeft } from '@/logic/attendance-code';
import { classTitle, findLecture, seriesFrom, studentsOf } from '@/logic/classroom';
import { isOnlineClassroom } from '@/logic/online-attendance';
import { personTag } from '@/logic/people';
import { statusOf, summarise } from '@/logic/records';

export default function SessionScreen() {
  const { lectureId } = useLocalSearchParams<{ lectureId: string }>();
  const { user, data, people, openSession, closeSession, reviewCheckIn, removeLecture, removeLectures } = useApp();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const now = useNow(500);
  const [slide, setSlide] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmSeries, setConfirmSeries] = useState(false);
  const [working, setWorking] = useState(false); // waiting for the server
  const [message, setMessage] = useState<Message | null>(null);
  useLiveLecture(lectureId); // an online classroom: look at who has checked in every few seconds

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
  const code = codeFor(classroom.secret, lecture.id, now);
  const left = secondsLeft(now);

  const rows = studentsOf(classroom, people).map((student) => ({
    student,
    ...statusOf(data.records, student.id, lecture, new Date(now), session),
  }));
  const { counts } = summarise(rows.flatMap((row) => (row.status ? [{ status: row.status }] : [])));
  const blocked = data.blocked.filter((b) => b.lectureId === lecture.id);
  const online = isOnlineClassroom(classroom);

  // Runs something that goes to the server first (start, end, approve, reject) and shows what went wrong.
  async function run(work: Promise<string | null>) {
    setWorking(true);
    setMessage(null);
    const problem = await work;
    if (problem) setMessage({ tone: 'error', text: problem });
    setWorking(false);
  }

  // After removing, this lecture's report page can be one step back and would say "not found": go to the classroom
  // with the home screen below it.
  function leave() {
    const classroomPage = { pathname: '/classroom/[id]', params: { id: classroom.id } } as const;
    if (router.canDismiss()) {
      router.dismissAll();
      router.push(classroomPage);
    } else router.replace(classroomPage);
  }

  function remove() {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    removeLecture(classroom.id, lecture.id);
    leave();
  }

  // A weekly lecture is one lecture per week: this one and the same lecture on every later week, in one go.
  const series = seriesFrom(classroom.lectures, lecture);
  function removeSeries() {
    if (!confirmSeries) {
      setConfirmSeries(true);
      return;
    }
    removeLectures(
      classroom.id,
      series.map((l) => l.id),
    );
    leave();
  }

  return (
    <Screen>
      <HomeLink />
      <LectureBox classroom={classroom} lecture={lecture} />

      <Muted>
        Lecture hall location: {classroom.hall ? 'set' : 'not set'}. If it is not set, check-ins wait for your approval. Save
        it on the classroom page.
      </Muted>

      {session === 'open' ? (
        <Card>
          <Muted>Show this code to the class</Muted>
          <Text style={[styles.code, { color: colors.text }]}>{code}</Text>
          <Muted>New code in {left} s</Muted>
          <Button title="Show on slide" onPress={() => setSlide(true)} />
          <Button variant="danger" title="End attendance" loading={working} onPress={() => void run(closeSession(lecture.id))} />
        </Card>
      ) : (
        <Button
          title={session === 'closed' ? 'Reopen attendance' : 'Start attendance'}
          loading={working}
          onPress={() => void run(openSession(lecture.id))}
        />
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button
        variant="secondary"
        title="View report"
        onPress={() => router.push({ pathname: '/report/[lectureId]', params: { lectureId: lecture.id } })}
      />

      <Title>Students</Title>
      <StatusTiles counts={counts} />
      {rows.length === 0 && <Muted>No students yet. Students who join from your link appear here.</Muted>}
      {rows.map(({ student, status, note }) => (
        <Card key={student.id}>
          <Body>
            {student.name} ({personTag(student)})
          </Body>
          {status ? <StatusBadge status={status} /> : <Muted>Not checked in yet</Muted>}
          {note && <Muted>{note}</Muted>}
          {status === 'pending' && (
            <Row>
              <Button title="Approve" disabled={working} onPress={() => void run(reviewCheckIn(lecture.id, student.id, true))} />
              <Button
                variant="danger"
                title="Reject"
                disabled={working}
                onPress={() => void run(reviewCheckIn(lecture.id, student.id, false))}
              />
            </Row>
          )}
        </Card>
      ))}
      <Muted>
        {online
          ? 'The list updates by itself every few seconds. A student who has not checked in when you end attendance, or when the lecture ends, is marked absent.'
          : 'The list updates by itself. Demo: it shows check-ins made on this phone only.'}
      </Muted>

      {blocked.length > 0 && <Title>Blocked attempts</Title>}
      {blocked.map((attempt, index) => (
        <Notice key={index} tone="error">
          {attempt.time} · {people.find((p) => p.id === attempt.studentId)?.name ?? attempt.studentId}: {attempt.reason}
        </Notice>
      ))}

      <Button variant="danger" title={confirmRemove ? 'Tap again to remove this lecture' : 'Remove this lecture'} onPress={remove} />
      {series.length > 1 && (
        <Button
          variant="danger"
          title={confirmSeries ? `Tap again to remove ${series.length} lectures` : `Remove this and all later weeks (${series.length} lectures)`}
          onPress={removeSeries}
        />
      )}

      {/* The code in very large digits, for a projector or a slide. */}
      <Modal visible={slide} animationType="fade" onRequestClose={() => setSlide(false)}>
        <View style={[styles.slide, { backgroundColor: colors.background }]}>
          <Text style={[styles.slideTitle, { color: colors.text }]}>{classTitle(classroom)}</Text>
          <Text
            accessibilityLabel={`Attendance code ${code}`}
            style={[styles.slideCode, { color: colors.text, fontSize: Math.floor(Math.min(130, (width - 32) / 4.4)) }]}>
            {code}
          </Text>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.fill, { backgroundColor: colors.tint, width: `${(left / CONFIG.codePeriodSeconds) * 100}%` }]} />
          </View>
          <Text style={[styles.slideHint, { color: colors.mutedText }]}>New code in {left} s</Text>
          <Button variant="secondary" title="Close slide view" onPress={() => setSlide(false)} />
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 52, fontWeight: '800', letterSpacing: 6, textAlign: 'center' },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, gap: 24 },
  slideTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  slideCode: { fontWeight: '800', letterSpacing: 6 },
  track: { width: '80%', height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%' },
  slideHint: { fontSize: 18 },
});
