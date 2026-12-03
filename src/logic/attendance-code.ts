// The changing class code. The lecturer's phone and the student's phone each work it
// out from the classroom's secret and the current time, so two phones agree without a server.
//
// NOT SECURE: the secret travels inside the classroom link, so anyone with the link could
// work the codes out. In a real version only the server may create and check codes.
import { CONFIG } from '@/constants/config';

const PERIOD_MS = CONFIG.codePeriodSeconds * 1000;

// Turns text into a well-mixed number (FNV-1a hash with a final mix).
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function codeForPeriod(secret: string, lectureId: string, period: number) {
  return String(hash(`${period}|${lectureId}|${secret}`) % 1_000_000).padStart(6, '0');
}

export function codeFor(secret: string, lectureId: string, time: number) {
  return codeForPeriod(secret, lectureId, Math.floor(time / PERIOD_MS));
}

export function secondsLeft(time: number) {
  return Math.ceil((PERIOD_MS - (time % PERIOD_MS)) / 1000);
}

export function isCodeValid(entered: string, secret: string, lectureId: string, time: number) {
  if (entered === codeFor(secret, lectureId, time)) return true;
  const justChanged = time % PERIOD_MS < CONFIG.codeGraceSeconds * 1000;
  return justChanged && entered === codeFor(secret, lectureId, time - PERIOD_MS);
}
