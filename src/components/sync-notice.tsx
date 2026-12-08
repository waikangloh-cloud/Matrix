import { useApp } from '@/data/store';

import { Button, Notice } from './ui';

// Shown when an online account's classrooms could not be saved or fetched, with a way to try again.
// (Nothing is shown while everything works, and nothing for demo or MOE accounts.)
export function SyncNotice() {
  const { user, sync, syncNow } = useApp();
  if (user?.source !== 'online' || !sync.message) return null;
  return (
    <>
      <Notice tone="error">{sync.message}</Notice>
      <Button variant="secondary" title="Try again" loading={sync.phase === 'syncing'} onPress={() => void syncNow()} />
    </>
  );
}
