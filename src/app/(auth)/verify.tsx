import { useState } from 'react';

import { Body, Button, Field, Notice, Screen, Title } from '@/components/ui';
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

  return (
    <Screen>
      <Title>Enter your one-time code</Title>
      {/* A real app sends this by SMS or email from a server. */}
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
