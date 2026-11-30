// The colour-coded box for one class.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Lecture } from '@/data/types';

import { Row } from './ui';

type Props = { lecture: Lecture; onPress?: () => void; children?: ReactNode };

export function LectureBox({ lecture, onPress, children }: Props) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.box, { backgroundColor: lecture.color, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={styles.subject}>{lecture.subject}</Text>
      <Text style={styles.detail}>
        {lecture.start} – {lecture.end} · {lecture.venue}
      </Text>
      <Row>{children}</Row>
    </Pressable>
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
