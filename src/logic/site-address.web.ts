import { CONFIG } from '@/constants/config';

// Web version: links point to the address this page was opened from,
// plus the folder the site lives in (for example /Matrix on GitHub Pages).
// The one-page preview has no address that could open a link, so its links point to the web app.
export function siteAddress() {
  if (CONFIG.simulateLocation) return CONFIG.webAppUrl;
  return window.location.origin + (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
}
