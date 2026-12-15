// A classroom. Students see its schedule. The lecturer also shares the link, saves the hall
// location, adds lectures and watches the list of students.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { HallTools } from '@/components/hall-tools';
import { HomeLink } from '@/components/home-link';
import { ClassroomBox, Tag } from '@/components/lecture-box';
import { Schedule } from '@/components/schedule';
import { SyncNotice } from '@/components/sync-notice';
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
import { useSyncEvery } from '@/hooks/use-sync-every';
import {
  checkLectureForm,
  classTitle,
  DEFAULT_WEEKS,
  makeLectures,
  MAX_WEEKS,
  scheduleSummary,
  sortedLectures,
  studentsOf,
} from '@/logic/classroom';
import { addDays, dateKey, formatDate } from '@/logic/dates';
import { isDirty } from '@/logic/online-classrooms';
import { personTag } from '@/logic/people';
import { statusOf, summarise } from '@/logic/records';
import { lectureReport, reportSummary } from '@/logic/report';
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

  return (
    <Screen>
      <HomeLink />
      <SyncNotice />
      <ClassroomBox classroom={classroom} />

      <Title>Schedule</Title>
      {classroom.lectures.length === 0 && <Muted>Your lecturer has not added any lectures yet.</Muted>}
      <Schedule
        classroom={classroom}
        now={now}
        onOpen={(lecture) => router.push({ pathname: '/check-in/[lectureId]', params: { lectureId: lecture.id } })}
        tags={(lecture, group) => {
          const { status } = statusOf(data.records, studentId, lecture, now, data.sessions[lecture.id]);
          return (
            <>
              {group === 'ongoing' && <Tag text="Now" />}
              {status && <StatusBadge status={status} />}
            </>
          );
        }}
      />
      <Muted>Tap a lecture to send attendance.</Muted>
    </Screen>
  );
}

function LecturerView({ classroom }: { classroom: Classroom }) {
  const { data, user, people } = useApp();
  const online = user?.source === 'online';
  const now = new Date(useNow(15_000));
  const students = studentsOf(classroom, people);
  useSyncEvery(15_000); // see students join without waiting for the usual check

  return (
    <Screen>
      <HomeLink />
      <SyncNotice />
      <NotSavedNotice classroom={classroom} />
      <ClassroomBox classroom={classroom} />
      <ShareCard classroom={classroom} />

      <Card>
        <Title>Lecture hall</Title>
        <Muted>
          Stand in the hall and save its location. Students must be within {CONFIG.hallRadiusMeters} m to be marked present.
          {online ? '' : ' Share the link again after you change it.'}
        </Muted>
        <HallTools classroom={classroom} />
      </Card>

      <Title>Schedule</Title>
      {classroom.lectures.length === 0 && <Muted>No lectures yet. Add them below.</Muted>}
      <Schedule
        classroom={classroom}
        now={now}
        onOpen={(lecture, group) =>
          router.push({ pathname: group === 'past' ? '/report/[lectureId]' : '/session/[lectureId]', params: { lectureId: lecture.id } })
        }
        tags={(lecture, group) => {
          const session = data.sessions[lecture.id];
          return (
            <>
              {group === 'ongoing' && <Tag text="Now" />}
              {group !== 'past' && session === 'open' && <Tag text="Attendance open" />}
              {group === 'past' && <Tag text={reportSummary(lectureReport(students, data.records, lecture, now, session))} />}
            </>
          );
        }}
      />
      {classroom.lectures.length > 0 && (
        <Muted>
          Tap a lecture to take attendance. Tap a past lecture to see who did not check in. Set up with the wrong time? Open its first
          week and choose Remove this and all later weeks, then add it again.
        </Muted>
      )}

      <AddLectures classroom={classroom} />
      <StudentList classroom={classroom} />
    </Screen>
  );
}

// An online lecturer's classroom that the server does not have the latest version of yet.
function NotSavedNotice({ classroom }: { classroom: Classroom }) {
  const { user } = useApp();
  if (user?.source !== 'online' || !isDirty(classroom)) return null;
  return (
    <Notice tone="warn">
      {classroom.savedRev === undefined
        ? 'This classroom is not saved online yet, so students cannot join it. It is saved by itself as soon as you have internet.'
        : 'Your latest changes are not saved online yet. They are sent by themselves as soon as you have internet.'}
    </Notice>
  );
}

// The link students open to join. For an online lecturer it holds only the classroom's id; for others the
// classroom's details travel inside the link.
function ShareCard({ classroom }: { classroom: Classroom }) {
  const colors = useColors();
  const { user } = useApp();
  const online = user?.source === 'online';
  const [message, setMessage] = useState<Message | null>(null);
  const [link, setLink] = useState<string | null>(null);

  async function share() {
    const url = classroomLink(classroom, online);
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
        {online
          ? 'Students who open your link join this classroom. When you change the lectures or the hall location, their phones get the change by themselves.'
          : 'Students who open your link join this classroom. Share the link again after you change the lectures or the hall location.'}
      </Muted>
      <Button title="Share classroom link" onPress={share} disabled={online && classroom.savedRev === undefined} />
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
  const [repeat, setRepeat] = useState(true); // a lecture repeats every week unless the lecturer says "just once"
  const [weeks, setWeeks] = useState(DEFAULT_WEEKS);
  const [message, setMessage] = useState<Message | null>(null);
  const count = repeat ? weeks : 1;
  const form = { date, start: start.trim(), end: end.trim(), venue, weeks: count };
  const summary = scheduleSummary(form);

  function add() {
    const problem = checkLectureForm(classroom, form);
    if (problem) {
      setMessage({ tone: 'error', text: problem });
      return;
    }
    addLectures(classroom.id, makeLectures(classroom, form));
    setMessage({ tone: 'ok', text: count === 1 ? 'Lecture added.' : `${count} lectures added: ${summary}.` });
  }

  return (
    <Card>
      <Title>Add lectures</Title>
      <Muted>
        Add a lecture once and it repeats every week, so it shows on everyone&apos;s home screen on the day and the app can report who did
        not check in.
      </Muted>
      <Muted>First day</Muted>
      <Row>
        {days.map((day, n) => (
          <Chip key={day} label={n === 0 ? 'Today' : formatDate(day)} selected={date === day} onPress={() => setDate(day)} />
        ))}
      </Row>
      <Field label="Start time (24-hour, like 08:00)" value={start} onChangeText={setStart} maxLength={5} autoCorrect={false} />
      <Field label="End time (24-hour, like 10:00)" value={end} onChangeText={setEnd} maxLength={5} autoCorrect={false} />
      <Field label="Venue" value={venue} onChangeText={setVenue} maxLength={60} placeholder="Lecture Hall A" />
      <Muted>Repeat</Muted>
      <Row>
        <Chip label="Every week" selected={repeat} onPress={() => setRepeat(true)} />
        <Chip label="Just once" selected={!repeat} onPress={() => setRepeat(false)} />
      </Row>
      {repeat && (
        <Row>
          <Button variant="secondary" title="−" onPress={() => setWeeks(Math.max(1, weeks - 1))} />
          <Body>
            For {weeks} {weeks === 1 ? 'week' : 'weeks'}
          </Body>
          <Button variant="secondary" title="+" onPress={() => setWeeks(Math.min(MAX_WEEKS, weeks + 1))} />
        </Row>
      )}
      {summary && (
        <Muted>
          {summary}
          {count > 1 ? ` (${count} lectures)` : ''}
        </Muted>
      )}
      <Button title="Add to schedule" onPress={add} />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  );
}

// The lecturer's dashboard: every student, with one coloured circle per lecture.
function StudentList({ classroom }: { classroom: Classroom }) {
  const { data, addSampleStudents, people, user } = useApp();
  const online = user?.source === 'online';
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
        Green = present · Yellow = pending · Red = absent · Blue = MC submitted.{' '}
        {online
          ? 'Students appear here by themselves when they join with your link, and every check-in is saved online, so this list is the same on any phone.'
          : 'Demo: this list shows students who joined on this phone. Students on other phones need the online database.'}
      </Muted>
      {CONFIG.showTestTools && !online && (
        <Button variant="secondary" title="Add sample students (demo)" onPress={() => addSampleStudents(classroom.id)} />
      )}
    </>
  );
}
