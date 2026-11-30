import { router } from 'expo-router';

import { Body, Button, Muted, Screen, Title } from '@/components/ui';

export default function WelcomeScreen() {
  return (
    <Screen>
      <Title>MatrixSpace</Title>
      <Muted>Innovating Education for a Better Future · EduSync Technologies</Muted>
      <Body>Choose your role to sign in.</Body>
      <Button title="I am a Student" onPress={() => router.push({ pathname: '/login', params: { role: 'student' } })} />
      <Button
        title="I am a Lecturer"
        variant="secondary"
        onPress={() => router.push({ pathname: '/login', params: { role: 'lecturer' } })}
      />
    </Screen>
  );
}
