import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { DEMO_LECTURER_EMAIL, DEMO_STUDENT_EMAIL } from '@/data/sample-data';
import { useApp } from '@/data/store';
import { googleSignInReady } from '@/logic/google-sign-in';

export default function LoginScreen() {
  const { startSignIn } = useApp();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const problem = startSignIn(email);
    setError(problem);
    if (!problem) router.push('/verify');
  }

  return (
    <Screen>
      <Title>Sign in</Title>
      <Muted>
        {googleSignInReady()
          ? 'Demo accounts only. To use your real MOE account, go back and tap “Sign in with MOE account”.'
          : 'Use your official MOE email. The first time you sign in, this also registers you.'}
      </Muted>
      {CONFIG.showTestTools && <Muted>Demo app: use a demo account. Never type a real email or password.</Muted>}
      <Field
        label="MOE email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button title="Continue" onPress={submit} disabled={!email.trim()} />
      {CONFIG.showTestTools && (
        <>
          <Button variant="secondary" title="Fill in demo student" onPress={() => setEmail(DEMO_STUDENT_EMAIL)} />
          <Button variant="secondary" title="Fill in demo lecturer" onPress={() => setEmail(DEMO_LECTURER_EMAIL)} />
        </>
      )}
    </Screen>
  );
}
