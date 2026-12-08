import { useEffect } from 'react';

import { useApp } from '@/data/store';

// While a screen is open, check the server more often than usual (for example the lecturer's classroom
// screen, to see students join). Only does anything for an online account.
export function useSyncEvery(everyMs: number) {
  const { user, syncNow } = useApp();
  const online = user?.source === 'online';
  useEffect(() => {
    if (!online) return;
    const timer = setInterval(() => void syncNow(), everyMs);
    return () => clearInterval(timer);
  }, [online, syncNow, everyMs]);
}
