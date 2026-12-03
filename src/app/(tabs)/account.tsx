import { Button, Card, Muted, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';

export default function AccountScreen() {
  const { user, resetData, signOut } = useApp();
  if (!user) return null;

  return (
    <Screen>
      <Card>
        <Title>{user.name}</Title>
        <Muted>{user.email}</Muted>
        <Muted>
          {user.id} · {user.role === 'student' ? `Student · ${user.className}` : 'Lecturer'}
        </Muted>
      </Card>

      {CONFIG.showTestTools && (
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
