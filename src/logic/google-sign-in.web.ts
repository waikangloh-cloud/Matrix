// Sign in with a Google (MOE) account, web version. See google-token.ts for how it works.
//
// The person is sent to Google and comes back to this same page with the answer after the "#"
// in the address. Two things can happen then:
//   - Same browser as before (a normal tab): we kept the nonce here, so we can check the answer.
//   - A different window (an iPhone Home Screen app opens Google in a separate window that does
//     not share storage with the app): we cannot check it there, so that window shows a code to
//     copy, and the person pastes it in the app, which can check it.
import { CONFIG } from '@/constants/config';

import { siteAddress } from './site-address';
import {
  buildAuthUrl,
  checkIdToken,
  GOOGLE_KEYS_URL,
  parseGoogleReturn,
  peekEmail,
  randomText,
  type GoogleCheck,
  type GoogleReturn,
  type Jwk,
} from './google-token';

const FLOW_KEY = 'matrixspace-google-flow';
const FLOW_MAX_AGE_MS = 30 * 60 * 1000;
const RESUME_PATTERN = /^[A-Za-z0-9_-]{0,12000}$/; // a classroom link code (see share-link.ts)

// What this browser remembers between leaving for Google and coming back.
type Flow = { nonce: string; startedAt: number; resume?: string };

function readFlow(): Flow | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(FLOW_KEY) ?? 'null') as Partial<Flow> | null;
    if (!saved || typeof saved.nonce !== 'string' || typeof saved.startedAt !== 'number') return null;
    if (Date.now() - saved.startedAt > FLOW_MAX_AGE_MS || saved.startedAt > Date.now() + 60_000) return null;
    const resume = typeof saved.resume === 'string' && RESUME_PATTERN.test(saved.resume) ? saved.resume : undefined;
    return { nonce: saved.nonce, startedAt: saved.startedAt, resume };
  } catch {
    return null;
  }
}

function writeFlow(flow: Flow) {
  try {
    window.localStorage.setItem(FLOW_KEY, JSON.stringify(flow));
    return true;
  } catch {
    return false; // private browsing can refuse to save
  }
}

function clearFlow() {
  try {
    window.localStorage.removeItem(FLOW_KEY);
  } catch {}
}

// Not available in the one-page preview, in a frame (Google refuses frames), or without a Client ID.
export function googleSignInReady() {
  if (typeof window === 'undefined' || !CONFIG.googleClientId || CONFIG.simulateLocation) return false;
  try {
    return window.top === window.self && Boolean(globalThis.crypto?.subtle);
  } catch {
    return false;
  }
}

// True for a moment after the person taps the button. A second quick tap must not start a second
// sign-in, because the first one's nonce would be replaced. It is cleared after a moment
// because the page may stay open (an iPhone app opens Google in a window on top of it), and
// coming back with the Back button clears it too.
let leaving = false;
if (typeof window !== 'undefined') window.addEventListener('pageshow', () => (leaving = false));

export function startGoogleSignIn(resume?: string) {
  if (leaving) return true;
  const random = (bytes: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(bytes);
  const nonce = randomText(random);
  // "state" is sent because Google's guide asks for it. The nonce is what ties the answer to this sign-in.
  const state = randomText(random);
  const saved = writeFlow({ nonce, startedAt: Date.now(), resume: resume && RESUME_PATTERN.test(resume) ? resume : undefined });
  if (!saved) return false;
  leaving = true;
  setTimeout(() => (leaving = false), 1500);
  window.location.assign(
    buildAuthUrl({ clientId: CONFIG.googleClientId, redirectUri: `${siteAddress()}/`, nonce, state, domains: CONFIG.moeDomains }),
  );
  return true;
}

// ---- Coming back from Google ----

// Read once, when the page loads, before anything else changes the address.
let returned: GoogleReturn = readReturn();

function readReturn(): GoogleReturn {
  if (typeof window === 'undefined') return { kind: 'none' };
  const result = parseGoogleReturn(window.location.hash, window.location.search);
  if (result.kind !== 'none') {
    // Do not leave the token in the address bar or in the browser history.
    try {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    } catch {}
  }
  return result;
}

export function peekGoogleReturn(): GoogleReturn {
  return returned;
}

export function clearGoogleReturn() {
  returned = { kind: 'none' };
}

export function googleFlowInProgress() {
  return readFlow() !== null;
}

// Google answered with an error: that sign-in is over.
export function forgetGoogleFlow() {
  clearFlow();
}

// Only for showing "signed in as ...". Never used to sign anyone in.
export function emailInToken(idToken: string) {
  return peekEmail(idToken);
}

let keys: Jwk[] | null = null;

async function loadKeys() {
  if (keys) return keys;
  const response = await fetch(GOOGLE_KEYS_URL);
  const body = (await response.json()) as { keys?: Jwk[] };
  if (!response.ok || !Array.isArray(body.keys)) throw new Error('keys');
  keys = body.keys;
  return keys;
}

// Pressing the button twice, or React running an effect twice, must not check the same token twice
// at the same time. Once a check is over it is forgotten: a sign-in can be used only once.
const checks = new Map<string, Promise<GoogleCheck>>();

export function finishGoogleSignIn(idToken: string): Promise<GoogleCheck> {
  const token = idToken.trim();
  const running = checks.get(token);
  if (running) return running;

  const job = (async (): Promise<GoogleCheck> => {
    const flow = readFlow();
    if (!flow) {
      return { ok: false, message: 'This sign-in was not started here, or it took too long. Start again with "Sign in with MOE account".' };
    }
    let googleKeys: Jwk[];
    try {
      googleKeys = await loadKeys();
    } catch {
      checks.delete(token); // the person can try the same code again
      return { ok: false, message: 'Could not reach Google to check the sign-in. Check your internet and try again.' };
    }
    const result = await checkIdToken(token, {
      keys: googleKeys,
      clientId: CONFIG.googleClientId,
      nonce: flow.nonce,
      domains: CONFIG.moeDomains,
      now: Date.now(),
      subtle: globalThis.crypto.subtle,
    });
    clearFlow(); // a sign-in can be used only once
    return result.ok ? { ...result, resume: flow.resume } : result;
  })();

  checks.set(token, job);
  const forget = () => checks.delete(token);
  job.then(forget, forget);
  return job;
}

export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}
