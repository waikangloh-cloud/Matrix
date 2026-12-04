// "Are you a student or a lecturer?" Google knows the name and email but not this, so the
// person says it once. Used after the first MOE sign-in, and again to change it later.
import { useState } from 'react';

import { checkProfileForm, cleanClassName } from '@/logic/people';
import type { Role } from '@/data/types';

import { Body, Button, Chip, Field, Notice, Row, Title } from './ui';

type Props = {
  name: string;
  email: string;
  heading: string;
  submitLabel: string;
  initialRole?: Role;
  initialClass?: string;
  onSubmit: (input: { role: Role; className: string }) => void;
  onCancel: () => void;
};

export function ProfileForm({ name, email, heading, submitLabel, initialRole, initialClass, onSubmit, onCancel }: Props) {
  const [role, setRole] = useState<Role | null>(initialRole ?? null);
  const [className, setClassName] = useState(initialClass ?? '');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const problem = checkProfileForm(role, className);
    setError(problem);
    if (!problem && role) onSubmit({ role, className: cleanClassName(className) });
  }

  return (
    <>
      <Title>{heading}</Title>
      <Notice tone="ok">
        {name} · {email}
      </Notice>
      <Body>Google does not tell MatrixSpace whether you are a student or a lecturer, so choose it here.</Body>
      <Row>
        <Chip label="Student" selected={role === 'student'} onPress={() => setRole('student')} />
        <Chip label="Lecturer" selected={role === 'lecturer'} onPress={() => setRole('lecturer')} />
      </Row>
      {role === 'student' && (
        <Field
          label="Your class (for example F4T17)"
          value={className}
          onChangeText={setClassName}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
        />
      )}
      {role === 'lecturer' && (
        <Notice tone="warn">Lecturers create classrooms and take attendance. Choose this only if you are a lecturer.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <Button title={submitLabel} onPress={submit} disabled={!role} />
      <Button variant="secondary" title="Cancel" onPress={onCancel} />
    </>
  );
}
