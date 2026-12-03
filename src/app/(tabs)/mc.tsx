// MC & Absence: students send an MC letter, lecturers read them.
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { Body, Button, Card, Chip, Field, Muted, Notice, Row, Screen, Title, type Message } from '@/components/ui';
import { USERS } from '@/data/sample-data';
import { useApp } from '@/data/store';
import type { McSubmission } from '@/data/types';
import { addDays, dateKey, formatDate } from '@/logic/dates';
import { keepPhoto } from '@/logic/keep-photo';

export default function McScreen() {
  const { user, data } = useApp();
  if (!user) return null;
  if (user.role === 'student') return <StudentMc studentId={user.id} />;

  // Lecturers read the MC letters of students in their own classrooms.
  const myStudents = new Set(data.classrooms.filter((c) => c.lecturerId === user.id).flatMap((c) => c.studentIds));
  const received = data.mcs.filter((mc) => myStudents.has(mc.studentId));

  return (
    <Screen>
      <Title>MC letters received</Title>
      {received.length === 0 && <Muted>No MC letters yet.</Muted>}
      {received.map((mc) => (
        <McCard key={mc.id} mc={mc} />
      ))}
    </Screen>
  );
}

function StudentMc({ studentId }: { studentId: string }) {
  const { data, sendMc } = useApp();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [daysAgo, setDaysAgo] = useState(0);
  const [days, setDays] = useState(1);
  const [clinic, setClinic] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const startDates = [0, 1, 2, 3, 4, 5, 6].map((n) => dateKey(addDays(new Date(), -n)));

  async function pickPhoto(source: 'camera' | 'gallery') {
    setMessage(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setMessage({ tone: 'error', text: 'Camera permission was not allowed.' });
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5 };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) setPhotoUri(await keepPhoto(result.assets[0]));
    } catch {
      setMessage({ tone: 'error', text: 'Could not open the photo. Please try again.' });
    }
  }

  function submit() {
    if (!photoUri) return;
    const count = sendMc({
      studentId,
      startDate: startDates[daysAgo],
      days,
      clinic: clinic.trim(),
      reason: reason.trim(),
      photoUri,
    });
    setMessage({ tone: 'ok', text: `MC saved. Classes marked "MC submitted": ${count}.` });
    setPhotoUri(null);
    setDaysAgo(0);
    setDays(1);
    setClinic('');
    setReason('');
  }

  return (
    <Screen>
      <Title>1. Photo of your MC letter</Title>
      <Row>
        <Button title="Take photo" onPress={() => pickPhoto('camera')} />
        <Button variant="secondary" title="Choose from gallery" onPress={() => pickPhoto('gallery')} />
      </Row>
      {photoUri && <Image accessibilityLabel="MC photo preview" source={{ uri: photoUri }} style={styles.photo} resizeMode="contain" />}

      <Title>2. Details</Title>
      <Muted>First day on the MC</Muted>
      <Row>
        {startDates.map((date, n) => (
          <Chip key={date} label={n === 0 ? 'Today' : formatDate(date)} selected={daysAgo === n} onPress={() => setDaysAgo(n)} />
        ))}
      </Row>
      <Row>
        <Button variant="secondary" title="−" onPress={() => setDays(Math.max(1, days - 1))} />
        <Body>Number of days: {days}</Body>
        <Button variant="secondary" title="+" onPress={() => setDays(Math.min(14, days + 1))} />
      </Row>
      <Field label="Clinic or hospital" value={clinic} onChangeText={setClinic} />
      <Field label="Note (optional)" value={reason} onChangeText={setReason} multiline />

      <Button title="Submit MC" onPress={submit} disabled={!photoUri || !clinic.trim()} />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <Title>My MC letters</Title>
      {data.mcs.filter((mc) => mc.studentId === studentId).map((mc) => (
        <McCard key={mc.id} mc={mc} />
      ))}
    </Screen>
  );
}

function McCard({ mc }: { mc: McSubmission }) {
  const student = USERS.find((u) => u.id === mc.studentId);
  return (
    <Card>
      <Body>
        {student?.name} ({mc.studentId})
      </Body>
      <Muted>
        From {formatDate(mc.startDate)} · days: {mc.days} · {mc.clinic}
      </Muted>
      {mc.reason !== '' && <Muted>{mc.reason}</Muted>}
      <Image accessibilityLabel="MC letter" source={{ uri: mc.photoUri }} style={styles.photo} resizeMode="contain" />
    </Card>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 260, borderRadius: 8 },
});
