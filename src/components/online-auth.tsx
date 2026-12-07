// Sign in, or register, with a matric no. (students) or a staff no. (lecturers) and a password.
// The checks and the server calls are in logic/online-account.ts; this file is only the form.
import { useState } from 'react';

import { backend } from '@/backend';
import { useApp } from '@/data/store';
import type { Role } from '@/data/types';
import { registerOnline, signInOnlineAccount } from '@/logic/online-account';

import { Button, Chip, Field, Muted, Notice, Row } from './ui';

type Mode = 'signin' | 'register';

export function OnlineAuth() {
  const { signInOnline } = useApp();
  const [mode, setMode] = useState<Mode>('signin');
  const [role, setRole] = useState<Role>('student');
  const [idNumber, setIdNumber] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [lecturerCode, setLecturerCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registering = mode === 'register';
  const idLabel = !registering ? 'Matric no. or staff no.' : role === 'lecturer' ? 'Staff no.' : 'Matric no.';

  function switchTo(next: Mode) {
    if (busy) return;
    setMode(next);
    setError(null);
  }

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = registering
      ? await registerOnline(backend, { role, idNumber, name, className, lecturerCode, password, confirm })
      : await signInOnlineAccount(backend, idNumber, password);
    setBusy(false);
    if (result.ok) signInOnline(result.user); // from here the app shows the signed-in screens
    else setError(result.message);
  }

  return (
    <>
      <Row>
        <Chip label="Sign in" selected={!registering} onPress={() => switchTo('signin')} />
        <Chip label="Register" selected={registering} onPress={() => switchTo('register')} />
      </Row>
      <Muted>
        {registering
          ? 'New here? Register once with your number. After that, sign in on any phone.'
          : 'Sign in with the matric no. or staff no. you registered with.'}
      </Muted>

      {registering && (
        <Row>
          <Chip label="Student" selected={role === 'student'} onPress={() => setRole('student')} />
          <Chip label="Lecturer" selected={role === 'lecturer'} onPress={() => setRole('lecturer')} />
        </Row>
      )}

      <Field
        label={idLabel}
        value={idNumber}
        onChangeText={setIdNumber}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username"
        maxLength={24}
      />

      {registering && (
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" autoCorrect={false} maxLength={60} />
      )}
      {registering && role === 'student' && (
        <Field
          label="Your class (for example F4T17)"
          value={className}
          onChangeText={setClassName}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
        />
      )}
      {registering && role === 'lecturer' && (
        <>
          <Field
            label="Lecturer code"
            value={lecturerCode}
            onChangeText={setLecturerCode}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={40}
          />
          <Muted>Lecturers need the lecturer code from the app owner. Only choose Lecturer if you are one.</Muted>
        </>
      )}

      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={registering ? 'new-password' : 'current-password'}
        maxLength={100}
        returnKeyType={registering ? 'next' : 'go'}
        onSubmitEditing={registering ? undefined : submit}
      />
      {registering && (
        <Field
          label="Password again"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          maxLength={100}
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      )}
      <Row>
        <Chip
          label={showPassword ? 'Hide password' : 'Show password'}
          selected={showPassword}
          onPress={() => setShowPassword(!showPassword)}
        />
      </Row>

      {error && <Notice tone="error">{error}</Notice>}
      <Button title={registering ? 'Register' : 'Sign in'} onPress={submit} loading={busy} />

      {registering ? (
        <Muted>
          MatrixSpace saves your number, name and class online, so you can sign in on any phone. Your password is stored
          scrambled, so nobody can read it. If you forget it, ask the app owner: they remove your old account and you
          register again with the same number.
        </Muted>
      ) : (
        <Muted>
          Forgot your password? Ask the app owner. They remove your old account, then you register again with the same
          number.
        </Muted>
      )}
    </>
  );
}
