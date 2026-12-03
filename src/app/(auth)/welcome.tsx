import { router } from 'expo-router';

import { Body, Button, Muted, Screen, Title } from '@/components/ui';

export default function WelcomeScreen() {
  return (
    <Screen>
      <Title>MatrixSpace</Title>
      <Muted>Innovating Education for a Better Future · EduSync Technologies</Muted>
      <Body>Sign in or register with your official MOE email. Your name and details are found automatically.</Body>
      <Button title="Sign in with MOE email" onPress={() => router.push('/login')} />
    </Screen>
  );
}
