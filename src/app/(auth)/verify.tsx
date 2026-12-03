import { useState } from 'react';

import { Body, Button, Field, Muted, Notice, Screen, Title } from '@/components/ui';
import { USERS } from '@/data/sample-data';
import { useApp } from '@/data/store';

export default function VerifyScreen() {
  const { signIn, verifyCode, resendCode } = useApp();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!signIn) {
    return (
      <Screen>
        <Body>Please go back and sign in first.</Body>
      </Screen>
    );
  }

  // The details come from the account list, like a real app reading the MOE account.
  const found = USERS.find((u) => u.id === signIn.userId);

  return (
    <Screen>
      <Title>Enter your one-time code</Title>
      {found && (
        <Notice tone="ok">
          We found your account: {found.name} · {found.role === 'student' ? `Student, ${found.className}` : 'Lecturer'}
        </Notice>
      )}
      <Muted>A real app emails this code to {found?.email}.</Muted>
      {/* A real app sends the code by email from a server. */}
      <Notice tone="info">Demo mode: nothing is sent. Your code is {signIn.code}</Notice>
      <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
      {error && <Notice tone="error">{error}</Notice>}
      <Button title="Verify" onPress={() => setError(verifyCode(code))} disabled={code.length !== 6} />
      <Button
        variant="secondary"
        title="Send a new code"
        onPress={() => {
          resendCode();
          setCode('');
          setError(null);
        }}
      />
    </Screen>
  );
}
