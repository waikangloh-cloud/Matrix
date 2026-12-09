import { useEffect } from 'react';

import { useApp } from '@/data/store';

// While a screen is showing one lecture, look at that lecture's attendance on the server every few seconds (for
// example the lecturer's list of check-ins, or a student waiting for attendance to start). Only does anything
// for an online account and an online classroom. `active` = false stops the looking (nothing left to wait for).
export function useLiveLecture(lectureId: string, active = true, everyMs = 4000) {
  const { user, refreshLecture } = useApp();
  const online = user?.source === 'online';
  useEffect(() => {
    if (!online || !active) return;
    void refreshLecture(lectureId);
    const timer = setInterval(() => void refreshLecture(lectureId), everyMs);
    return () => clearInterval(timer);
  }, [online, active, refreshLecture, lectureId, everyMs]);
}
