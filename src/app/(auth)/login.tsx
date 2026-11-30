import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import type { Role } from '@/data/types';

export default function LoginScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const role: Role = params.role === 'lecturer' ? 'lecturer' : 'student';
  const { startSignIn } = useApp();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const problem = startSignIn(role, id, password);
    setError(problem);
    if (!problem) router.push('/verify');
  }

  return (
    <Screen>
      <Title>{role === 'student' ? 'Student sign in' : 'Lecturer sign in'}</Title>
      {CONFIG.showTestTools && <Muted>Demo app: use a demo account, never a real password.</Muted>}
      <Field
        label={role === 'student' ? 'Matric number' : 'Staff ID'}
        value={id}
        onChangeText={setId}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
      {error && <Notice tone="error">{error}</Notice>}
      <Button title="Continue" onPress={submit} disabled={!id || !password} />
      {CONFIG.showTestTools && (
        <Button
          variant="secondary"
          title="Fill in a demo account"
          onPress={() => {
            setId(role === 'student' ? 'S001' : 'L001');
            setPassword('demo123');
          }}
        />
      )}
    </Screen>
  );
}
