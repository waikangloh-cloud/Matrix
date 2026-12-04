// A classroom. Students see its schedule. The lecturer also shares the link, saves the hall
// location, adds lectures and watches the list of students.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { HallTools } from '@/components/hall-tools';
import { HomeLink } from '@/components/home-link';
import { ClassroomBox, LectureBox, Tag } from '@/components/lecture-box';
import {
  Body,
  Button,
  Card,
  Chip,
  Field,
  Muted,
  Notice,
  Row,
  Screen,
  StatusBadge,
  StatusDot,
  Title,
  type Message,
} from '@/components/ui';
import { STATUS_STYLE, useColors } from '@/constants/colors';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import type { AttendanceStatus, Classroom } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { checkLectureForm, classTitle, makeLectures, sortedLectures, studentsOf } from '@/logic/classroom';
import { addDays, dateKey, formatDate, isClassNow } from '@/logic/dates';
import { personTag } from '@/logic/people';
import { statusOf, summarise } from '@/logic/records';
import { classroomLink } from '@/logic/share-link';
import { shareText } from '@/logic/share-text';

export default function ClassroomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, data } = useApp();
  const classroom = data.classrooms.find((c) => c.id === id);

  if (!user || !classroom) {
    return (
      <Screen>
        <Body>Classroom not found.</Body>
      </Screen>
    );
  }
  if (user.role === 'lecturer' && classroom.lecturerId === user.id) return <LecturerView classroom={classroom} />;
  if (user.role === 'student' && classroom.studentIds.includes(user.id)) {
    return <StudentView classroom={classroom} studentId={user.id} />;
  }
  return (
    <Screen>
      <Body>You do not have access to this classroom.</Body>
    </Screen>
  );
}

function StudentView({ classroom, studentId }: { classroom: Classroom; studentId: string }) {
  const { data } = useApp();
  const now = new Date(useNow(15_000));
  const lectures = sortedLectures(classroom);

  return (
    <Screen>
      <HomeLink />
      <ClassroomBox classroom={classroom} />

      <Title>Schedule</Title>
      {lectures.length === 0 && <Muted>Your lecturer has not added any lectures yet.</Muted>}
      {lectures.map((lecture) => {
        const { status } = statusOf(data.records, studentId, lecture, now, data.sessions[lecture.id]);
        return (
          <LectureBox
            key={lecture.id}
            classroom={classroom}
            lecture={lecture}
            onPress={() => router.push({ pathname: '/check-in/[lectureId]', params: { lectureId: lecture.id } })}>
            {isClassNow(lecture, now) && <Tag text="Now" />}
            {status && <StatusBadge status={status} />}
          </LectureBox>
        );
      })}
      <Muted>Tap a lecture to send attendance.</Muted>
    </Screen>
  );
}

function LecturerView({ classroom }: { classroom: Classroom }) {
  const { data } = useApp();
  const now = new Date(useNow(15_000));
  const lectures = sortedLectures(classroom);

  return (
    <Screen>
      <HomeLink />
      <ClassroomBox classroom={classroom} />
      <ShareCard classroom={classroom} />

      <Card>
        <Title>Lecture hall</Title>
        <Muted>
          Stand in the hall and save its location. Students must be within {CONFIG.hallRadiusMeters} m to be marked present.
          Share the link again after you change it.
        </Muted>
        <HallTools classroom={classroom} />
      </Card>

      <Title>Schedule</Title>
      {lectures.length === 0 && <Muted>No lectures yet. Add them below.</Muted>}
      {lectures.map((lecture) => (
        <LectureBox
          key={lecture.id}
          classroom={classroom}
          lecture={lecture}
          onPress={() => router.push({ pathname: '/session/[lectureId]', params: { lectureId: lecture.id } })}>
          {isClassNow(lecture, now) && <Tag text="Now" />}
          {data.sessions[lecture.id] === 'open' && <Tag text="Attendance open" />}
        </LectureBox>
      ))}
      {lectures.length > 0 && <Muted>Tap a lecture to take attendance.</Muted>}

      <AddLectures classroom={classroom} />
      <StudentList classroom={classroom} />
    </Screen>
  );
}

// The link students open to join. The classroom's details travel inside the link.
function ShareCard({ classroom }: { classroom: Classroom }) {
  const colors = useColors();
  const [message, setMessage] = useState<Message | null>(null);
  const [link, setLink] = useState<string | null>(null);

  async function share() {
    const url = classroomLink(classroom);
    const outcome = await shareText(`Join ${classTitle(classroom)} on MatrixSpace: ${url}`);
    setLink(outcome === 'failed' ? url : null);
    if (outcome === 'copied') setMessage({ tone: 'ok', text: 'Link copied. Paste it in your class chat.' });
    else if (outcome === 'shared') setMessage({ tone: 'ok', text: 'Link shared.' });
    else if (outcome === 'failed') {
      setMessage({ tone: 'warn', text: 'Could not share by itself. Press and hold the link below to copy it.' });
    } else setMessage(null);
  }

  return (
    <Card>
      <Title>Share with students</Title>
      <Muted>
        Students who open your link join this classroom. Share the link again after you change the lectures or the hall
        location.
      </Muted>
      <Button title="Share classroom link" onPress={share} />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {link && (
        <Text selectable style={{ color: colors.mutedText, fontSize: 12 }}>
          {link}
        </Text>
      )}
    </Card>
  );
}

// Dates for the next two weeks, as buttons to choose from.
const nextDays = () => Array.from({ length: 14 }, (_, n) => dateKey(addDays(new Date(), n)));

function AddLectures({ classroom }: { classroom: Classroom }) {
  const { addLectures } = useApp();
  const lectures = sortedLectures(classroom);
  const [days] = useState(nextDays);
  const [date, setDate] = useState(days[0]);
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('10:00');
  const [venue, setVenue] = useState(lectures.length > 0 ? lectures[lectures.length - 1].venue : '');
  const [weeks, setWeeks] = useState(1);
  const [message, setMessage] = useState<Message | null>(null);

  function add() {
    const form = { date, start: start.trim(), end: end.trim(), venue, weeks };
    const problem = checkLectureForm(classroom, form);
    if (problem) {
      setMessage({ tone: 'error', text: problem });
      return;
    }
    addLectures(classroom.id, makeLectures(classroom, form));
    setMessage({ tone: 'ok', text: weeks === 1 ? 'Lecture added.' : `${weeks} lectures added, one each week.` });
  }

  return (
    <Card>
      <Title>Add lectures</Title>
      <Muted>First day</Muted>
      <Row>
        {days.map((day, n) => (
          <Chip key={day} label={n === 0 ? 'Today' : formatDate(day)} selected={date === day} onPress={() => setDate(day)} />
        ))}
      </Row>
      <Field label="Start time (24-hour, like 08:00)" value={start} onChangeText={setStart} maxLength={5} autoCorrect={false} />
      <Field label="End time (24-hour, like 10:00)" value={end} onChangeText={setEnd} maxLength={5} autoCorrect={false} />
      <Field label="Venue" value={venue} onChangeText={setVenue} maxLength={60} placeholder="Lecture Hall A" />
      <Row>
        <Button variant="secondary" title="−" onPress={() => setWeeks(Math.max(1, weeks - 1))} />
        <Body>Weeks in a row: {weeks}</Body>
        <Button variant="secondary" title="+" onPress={() => setWeeks(Math.min(16, weeks + 1))} />
      </Row>
      <Button title="Add to schedule" onPress={add} />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  );
}

// The lecturer's dashboard: every student, with one coloured circle per lecture.
function StudentList({ classroom }: { classroom: Classroom }) {
  const { data, addSampleStudents, people } = useApp();
  const now = new Date(useNow(15_000));
  const lectures = sortedLectures(classroom);
  const students = studentsOf(classroom, people);

  return (
    <>
      <Title>Students ({students.length})</Title>
      {students.length === 0 && <Muted>No students yet. Students who join from your link appear here.</Muted>}
      {students.map((student) => {
        const entries = lectures.map((lecture) => ({
          lecture,
          ...statusOf(data.records, student.id, lecture, now, data.sessions[lecture.id]),
        }));
        const known = entries.flatMap((e) => (e.status ? [{ status: e.status as AttendanceStatus }] : []));
        const { rate } = summarise(known);
        return (
          <Card key={student.id}>
            <Body>{student.name}</Body>
            <Muted>
              {personTag(student)} · {student.className}
              {rate === null ? '' : ` · ${rate}% attendance`}
            </Muted>
            <Row>
              {entries.map((e) => (
                <StatusDot
                  key={e.lecture.id}
                  status={e.status}
                  label={`${formatDate(e.lecture.date)}: ${e.status ? STATUS_STYLE[e.status].label : 'not yet'}`}
                />
              ))}
            </Row>
          </Card>
        );
      })}
      <Muted>
        Green = present · Yellow = pending · Red = absent · Blue = MC submitted. Demo: this list shows students who
        joined on this phone. Students on other phones need the online database.
      </Muted>
      {CONFIG.showTestTools && (
        <Button variant="secondary" title="Add sample students (demo)" onPress={() => addSampleStudents(classroom.id)} />
      )}
    </>
  );
}
