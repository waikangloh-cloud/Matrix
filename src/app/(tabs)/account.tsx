import { useState } from 'react';

import { ProfileForm } from '@/components/profile-form';
import { Button, Card, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { personTag } from '@/logic/people';

export default function AccountScreen() {
  const { user, resetData, signOut, eraseThisPhone, updateMoeProfile } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  if (!user) return null;
  const real = user.source === 'google'; // a real MOE account, not a demo person

  if (real && editing) {
    return (
      <Screen>
        <ProfileForm
          heading="Change role or class"
          name={user.name}
          email={user.email}
          submitLabel="Save"
          initialRole={user.role}
          initialClass={user.className}
          onSubmit={(input) => {
            updateMoeProfile(input);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Card>
        <Title>{user.name}</Title>
        <Muted>{user.email}</Muted>
        <Muted>
          {real ? 'MOE account' : personTag(user)} · {user.role === 'student' ? `Student · ${user.className}` : 'Lecturer'}
        </Muted>
      </Card>

      {real && <Button variant="secondary" title="Change role or class" onPress={() => setEditing(true)} />}

      {real && (
        <Card>
          <Title>Your data on this phone</Title>
          <Muted>
            MatrixSpace keeps your name, email, classrooms and attendance on this phone only. Nothing is sent to a server.
          </Muted>
          {confirmErase ? (
            <>
              <Notice tone="warn">
                This removes your account, classrooms, attendance and MC letters from this phone. It cannot be undone.
              </Notice>
              <Button variant="danger" title="Yes, erase everything" onPress={eraseThisPhone} />
              <Button variant="secondary" title="Cancel" onPress={() => setConfirmErase(false)} />
            </>
          ) : (
            <Button variant="secondary" title="Erase everything on this phone" onPress={() => setConfirmErase(true)} />
          )}
        </Card>
      )}

      {CONFIG.showTestTools && !real && (
        <Card>
          <Title>Demo tools</Title>
          <Muted>
            Puts the three sample classrooms and their history back. Classrooms you made or joined on this phone are removed.
          </Muted>
          <Button variant="secondary" title="Reset demo data" onPress={resetData} />
        </Card>
      )}

      <Button variant="danger" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
