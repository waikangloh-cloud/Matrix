import { useState } from 'react';

import { ProfileForm } from '@/components/profile-form';
import { Button, Card, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { formatTime } from '@/logic/dates';
import { isDirty } from '@/logic/online-classrooms';
import { accountLabel } from '@/logic/people';

export default function AccountScreen() {
  const { user, data, sync, syncNow, resetData, signOut, eraseThisPhone, updateMoeProfile } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  if (!user) return null;
  const online = user.source === 'online'; // registered with a matric no. or lecturer code, kept by the server
  const moe = user.source === 'google'; // signed in with an MOE (Google) account
  const real = online || moe; // not a demo person
  // A lecturer's classrooms that the server does not have the latest version of yet (erasing would lose that).
  const unsaved = online && user.role === 'lecturer' ? data.classrooms.filter((c) => c.lecturerId === user.id && isDirty(c)).length : 0;

  if (moe && editing) {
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
        {!online && <Muted>{user.email}</Muted>}
        <Muted>
          {accountLabel(user)} · {user.role === 'student' ? (user.className ? `Student · ${user.className}` : 'Student') : 'Lecturer'}
        </Muted>
      </Card>

      {moe && <Button variant="secondary" title="Change role or class" onPress={() => setEditing(true)} />}

      {real && (
        <Card>
          <Title>{online ? 'Your data' : 'Your data on this phone'}</Title>
          <Muted>
            {online
              ? 'Your name, number, class and classrooms are saved online, so you can sign in on any phone and find them there. Attendance and MC letters are still kept on this phone only.'
              : 'MatrixSpace keeps your name, email, classrooms and attendance on this phone only. Nothing is sent to a server.'}
          </Muted>
          {online && (
            <>
              <Muted>
                {sync.phase === 'syncing'
                  ? 'Checking for changes…'
                  : sync.at
                    ? `Classrooms last checked at ${formatTime(new Date(sync.at))}.`
                    : 'Classrooms have not been checked yet.'}
              </Muted>
              {sync.message && <Notice tone="error">{sync.message}</Notice>}
              {unsaved > 0 && (
                <Notice tone="warn">
                  {unsaved === 1 ? '1 classroom has' : `${unsaved} classrooms have`} changes that are not saved online yet.
                </Notice>
              )}
              <Button variant="secondary" title="Check for changes now" loading={sync.phase === 'syncing'} onPress={() => void syncNow()} />
            </>
          )}
          {confirmErase ? (
            <>
              <Notice tone="warn">
                {online
                  ? 'This removes the classrooms, attendance and MC letters from this phone and signs you out. Your account and classrooms stay online: sign in again with your number and password to get your classrooms back. Attendance and MC letters are only on this phone, so they are lost.'
                  : 'This removes your account, classrooms, attendance and MC letters from this phone. It cannot be undone.'}
              </Notice>
              {unsaved > 0 && (
                <Notice tone="error">
                  {unsaved === 1 ? '1 classroom has' : `${unsaved} classrooms have`} changes that are not saved online yet. Those changes
                  will be lost.
                </Notice>
              )}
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
