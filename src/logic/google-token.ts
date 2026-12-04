// Sign in with a Google account, done in the browser with no server.
//
// How it works:
//   1. The app sends the person to Google with a random "nonce" it keeps.
//   2. The person signs in at Google. Google sends them back with an "ID token":
//      a signed note that says who they are.
//   3. The app checks the note: Google's signature, that it is for this app, that it is fresh,
//      that it carries our nonce, and that the account belongs to an MOE domain.
// This file holds the checks. They are plain functions, so they can be tested without a browser.

// "id" is this app's own name for the account: made from Google's account number, so it never
// changes, and short enough to travel inside a classroom link.
export type MoeProfile = { id: string; email: string; name: string };

export type CheckResult = { ok: true; profile: MoeProfile } | { ok: false; message: string };

// The answer the app gets after a sign-in. "resume" is what the person was doing before
// (for example a classroom link they wanted to open), so the app can take them back to it.
export type GoogleCheck = { ok: true; profile: MoeProfile; resume?: string } | { ok: false; message: string };

export type Jwk = { kid: string; kty: string; n: string; e: string };

export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const MAX_TOKEN_LENGTH = 4096;
const CLOCK_SKEW_SECONDS = 60; // phones' clocks are never exactly right
const MAX_AGE_SECONDS = 15 * 60; // a sign-in must be used within 15 minutes

const START_AGAIN = 'Start again with "Sign in with MOE account".';

// The address that sends the person to Google's sign-in page.
export function buildAuthUrl(input: { clientId: string; redirectUri: string; nonce: string; state: string; domains: string[] }) {
  const query = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: input.nonce,
    state: input.state,
    prompt: 'select_account',
    // One school domain: show only those accounts. Several: show every school (Workspace) account.
    hd: input.domains.length === 1 ? input.domains[0] : '*',
  });
  return `${GOOGLE_AUTH_URL}?${query.toString()}`;
}

// Explains Google's error codes in plain words.
export function describeGoogleError(code: string, description?: string) {
  switch (code) {
    case 'access_denied':
      return 'The sign-in was cancelled, or your school does not allow this app yet. If your school blocks it, its IT admin has to allow MatrixSpace.';
    case 'admin_policy_enforced':
      return 'Your school’s Google settings block this app. Its IT admin has to allow MatrixSpace.';
    case 'access_not_configured':
      return 'Your school has not approved this app yet. Its IT admin has to allow MatrixSpace.';
    case 'org_internal':
      return 'This app is set to “internal” in Google Cloud. Change the audience to “External”.';
    case 'disallowed_useragent':
      return 'Google does not allow sign-in inside this window. Open MatrixSpace in Safari or Chrome and sign in there.';
    case 'redirect_uri_mismatch':
    case 'invalid_client':
    case 'unauthorized_client':
      return 'The Google sign-in is set up wrongly (the app address or the Client ID does not match). Tell the person who made the app.';
    default:
      return `Google could not sign you in (${code}${description ? `: ${description.slice(0, 120)}` : ''}).`;
  }
}

// What the page was opened with after Google sent the person back: a token, an error, or nothing.
// Google puts the answer after the "#" in the address.
export type GoogleReturn = { kind: 'none' } | { kind: 'token'; idToken: string } | { kind: 'error'; message: string };

export function parseGoogleReturn(hash: string, search = ''): GoogleReturn {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const query = new URLSearchParams(search.replace(/^\?/, ''));
  const error = fragment.get('error') ?? query.get('error');
  if (error) {
    return { kind: 'error', message: describeGoogleError(error, fragment.get('error_description') ?? query.get('error_description') ?? undefined) };
  }
  const idToken = fragment.get('id_token');
  if (idToken) return { kind: 'token', idToken: idToken.trim() };
  return { kind: 'none' };
}

// ---- Reading the token ----

const PART = /^[A-Za-z0-9_-]+$/;

function bytesFromBase64Url(text: string) {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readJson(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(new TextDecoder().decode(bytesFromBase64Url(text)));
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function splitToken(token: string) {
  if (token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split('.');
  return parts.length === 3 && parts.every((part) => PART.test(part)) ? parts : null;
}

// Only for showing "signed in as ...". It is NOT checked, so it is never used to sign anyone in.
export function peekEmail(token: string) {
  const parts = splitToken(token.trim());
  const email = parts ? readJson(parts[1])?.email : undefined;
  return typeof email === 'string' && email.length <= 120 ? email : null;
}

// Names come from Google, but they are shown on screen, so keep them tidy.
export function cleanName(name: unknown, email: string) {
  const text = typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  return (text || email.split('@')[0]).slice(0, 60);
}

// ---- Checking the token ----

export type CheckOptions = {
  keys: Jwk[]; // Google's public keys
  clientId: string;
  nonce: string; // the one this app made before sending the person to Google
  domains: string[]; // allowed school domains
  now: number; // Date.now()
  subtle: SubtleCrypto;
};

export async function checkIdToken(rawToken: string, options: CheckOptions): Promise<CheckResult> {
  const fail = (message: string): CheckResult => ({ ok: false, message });
  const token = rawToken.trim();
  const parts = splitToken(token);
  const header = parts ? readJson(parts[0]) : null;
  const claims = parts ? readJson(parts[1]) : null;
  if (!parts || !header || !claims) return fail(`That sign-in code is not valid. ${START_AGAIN}`);

  // 1. Google's signature. Without it anyone could write a note that says they are someone else.
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return fail(`That sign-in code is not valid. ${START_AGAIN}`);
  const jwk = options.keys.find((key) => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) return fail(`Google’s keys have changed. ${START_AGAIN}`);
  let signatureOk = false;
  try {
    const key = await options.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    signatureOk = await options.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      bytesFromBase64Url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
  } catch {
    signatureOk = false;
  }
  if (!signatureOk) return fail(`Google’s signature on that sign-in could not be confirmed. ${START_AGAIN}`);

  // 2. Is it for this app, from Google, and fresh?
  const seconds = Math.floor(options.now / 1000);
  if (typeof claims.iss !== 'string' || !ISSUERS.includes(claims.iss)) return fail(`That sign-in did not come from Google. ${START_AGAIN}`);
  if (claims.aud !== options.clientId) return fail(`That sign-in was made for a different app. ${START_AGAIN}`);
  const { exp, iat } = claims;
  if (typeof exp !== 'number' || typeof iat !== 'number') return fail(`That sign-in code is not valid. ${START_AGAIN}`);
  if (exp < seconds - CLOCK_SKEW_SECONDS || iat < seconds - MAX_AGE_SECONDS) return fail(`That sign-in is too old. ${START_AGAIN}`);
  if (iat > seconds + CLOCK_SKEW_SECONDS) return fail('The date or time on this phone looks wrong. Set it to automatic and try again.');
  if (typeof claims.nonce !== 'string' || claims.nonce !== options.nonce) {
    return fail(`That sign-in was not started in this app. ${START_AGAIN}`);
  }

  // 3. Is the person who they say they are, and do they belong to an MOE domain?
  const { sub, email, hd } = claims;
  if (typeof sub !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(sub)) return fail(`That sign-in code is not valid. ${START_AGAIN}`);
  if (typeof email !== 'string' || email.length > 120 || !/^[^@\s]+@[^@\s]+$/.test(email)) {
    return fail(`That sign-in code is not valid. ${START_AGAIN}`);
  }
  if (claims.email_verified !== true) return fail('Google says this email address is not verified.');
  const lowered = email.toLowerCase();
  const domain = typeof hd === 'string' ? hd.toLowerCase() : '';
  const belongs = domain !== '' && options.domains.includes(domain) && lowered.endsWith(`@${domain}`);
  if (!belongs) {
    return fail(`${lowered} is not an MOE account. Sign in with your school account (it ends with @${options.domains[0]}).`);
  }

  let id: string;
  try {
    id = await accountId(sub, options.subtle);
  } catch {
    return fail(`That sign-in code is not valid. ${START_AGAIN}`);
  }
  return { ok: true, profile: { id, email: lowered, name: cleanName(claims.name, lowered) } };
}

// Google's account number is long and the same in every app. This app keeps a short one of its own
// (a "g" and 15 letters/numbers made from it), which fits in a classroom link and is not shared.
export async function accountId(sub: string, subtle: SubtleCrypto) {
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(`matrixspace:${sub}`));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `g${hex.slice(0, 15)}`;
}

// The sign-in code is the long text with two dots. A person may paste it with other words around it.
export function findTokenIn(text: string) {
  const look = (where: string) => where.match(/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g);
  const found = look(text) ?? look(text.replace(/\s+/g, ''));
  return found ? found.reduce((longest, piece) => (piece.length > longest.length ? piece : longest)) : null;
}

// A random text made of letters and numbers, for the nonce and state.
// "fill" puts random bytes into the array it is given (crypto.getRandomValues does that).
export function randomText(fill: (bytes: Uint8Array<ArrayBuffer>) => unknown, length = 16) {
  const bytes = new Uint8Array(length);
  fill(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
