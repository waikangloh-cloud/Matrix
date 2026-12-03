import { useState } from 'react';

import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { getPosition } from '@/logic/get-position';

import { Button, Muted } from './ui';

// Saves the phone's current position as the centre of this classroom's lecture hall.
export function SetHallButton({ classroomId }: { classroomId: string }) {
  const { setHall } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    const position = await getPosition();
    setBusy(false);
    if (!position.ok) {
      setMessage(position.reason);
      return;
    }
    const { latitude, longitude, accuracy } = position.reading;
    setHall(classroomId, { latitude, longitude });
    if (CONFIG.simulateLocation) setMessage('Hall location saved (pretend location in this preview).');
    else if (accuracy === null) setMessage('Hall location saved.');
    else setMessage(`Hall location saved (GPS accuracy about ${Math.round(accuracy)} m).`);
  }

  return (
    <>
      <Button variant="secondary" title="Set hall to where I am" onPress={save} loading={busy} />
      {message && <Muted>{message}</Muted>}
    </>
  );
}
