import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import type { Classroom } from '@/data/types';

import { SetHallButton } from './set-hall-button';
import { Button, Muted } from './ui';

// The lecture hall's saved location, with buttons to change it.
// The two test buttons let one phone try the "too far away" rule.
export function HallTools({ classroom }: { classroom: Classroom }) {
  const { setHall } = useApp();
  const { hall } = classroom;

  return (
    <>
      <Muted>Lecture hall location: {hall ? 'set' : 'not set'}</Muted>
      <SetHallButton classroomId={classroom.id} />
      {CONFIG.showTestTools && (
        <>
          <Button
            variant="secondary"
            title="Move hall 5 km away (test blocking)"
            disabled={!hall}
            onPress={() => hall && setHall(classroom.id, { ...hall, latitude: hall.latitude + 0.045 })}
          />
          <Button variant="secondary" title="Clear hall location" disabled={!hall} onPress={() => setHall(classroom.id, null)} />
        </>
      )}
    </>
  );
}
