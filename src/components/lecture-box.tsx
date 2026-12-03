// The colour-coded boxes for a lecture and for a whole classroom.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Classroom, Lecture } from '@/data/types';
import { classTitle } from '@/logic/classroom';
import { formatDate } from '@/logic/dates';

import { Row } from './ui';

type BoxProps = { title: string; detail: string; color: string; onPress?: () => void; children?: ReactNode };

function ColorBox({ title, detail, color, onPress, children }: BoxProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.box, { backgroundColor: color, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={styles.subject}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <Row>{children}</Row>
    </Pressable>
  );
}

type LectureProps = { classroom: Classroom; lecture: Lecture; onPress?: () => void; children?: ReactNode };

// "Mathematics Lecture – F4T17", with the date, time and venue of one lecture.
export function LectureBox({ classroom, lecture, onPress, children }: LectureProps) {
  const detail = `${formatDate(lecture.date)} · ${lecture.start} – ${lecture.end} · ${lecture.venue}`;
  return (
    <ColorBox title={classTitle(classroom)} detail={detail} color={classroom.color} onPress={onPress}>
      {children}
    </ColorBox>
  );
}

type ClassroomProps = { classroom: Classroom; onPress?: () => void; children?: ReactNode };

export function ClassroomBox({ classroom, onPress, children }: ClassroomProps) {
  const count = classroom.lectures.length;
  const detail = `Lecturer: ${classroom.lecturerName} · ${count} ${count === 1 ? 'lecture' : 'lectures'}`;
  return (
    <ColorBox title={classTitle(classroom)} detail={detail} color={classroom.color} onPress={onPress}>
      {children}
    </ColorBox>
  );
}

export function Tag({ text }: { text: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: 18, borderRadius: 16, gap: 6 },
  subject: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  detail: { color: '#ffffff', fontSize: 15 },
  tag: { backgroundColor: '#ffffff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  tagText: { color: '#111111', fontSize: 13, fontWeight: '700' },
});
