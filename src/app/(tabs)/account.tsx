import { SetHallButton } from '@/components/set-hall-button';
import { Button, Card, Muted, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';

export default function AccountScreen() {
  const { user, data, setHall, resetData, signOut } = useApp();
  if (!user) return null;

  return (
    <Screen>
      <Card>
        <Title>{user.name}</Title>
        <Muted>
          {user.id} · {user.role === 'student' ? 'Student' : 'Lecturer'}
        </Muted>
      </Card>

      {CONFIG.showTestTools && (
        <Card>
          <Title>Demo tools</Title>
          <Muted>Lecture hall location: {data.hall ? 'set' : 'not set'}</Muted>
          <SetHallButton />
          <Button
            variant="secondary"
            title="Move hall 5 km away (test blocking)"
            disabled={!data.hall}
            onPress={() => {
              if (data.hall) setHall({ ...data.hall, latitude: data.hall.latitude + 0.045 });
            }}
          />
          <Button variant="secondary" title="Clear hall location" disabled={!data.hall} onPress={() => setHall(null)} />
          <Button variant="secondary" title="Reset demo data" onPress={resetData} />
        </Card>
      )}

      <Button variant="danger" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
