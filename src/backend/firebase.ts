// Talks to Firebase (Google's free online service) with plain web requests. Plain requests work
// the same in the web app and in the phone apps, and they can be tested without the internet.
//
//   Authentication   makes accounts and checks passwords. Google keeps the passwords, scrambled.
//                    This app never stores a password and never writes one in a log.
//   Realtime Database  a tree of JSON that every phone can read and write, guarded by the rules in
//                    database.rules.json (the rules, not the app, decide who may read or write what).
//
// The Web API key and the database address are NOT secrets: they only say which project to talk to.

export type Storage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
};

export type BackendOptions = {
  apiKey: string;
  databaseUrl: string;
  fetch?: typeof fetch; // for tests
  now?: () => number; // for tests
  storage?: Storage; // where the "stay signed in" key is kept
  timeoutMs?: number;
};

// Everything that can go wrong comes out as one of these, with a short code such as "NETWORK"
// or "EMAIL_EXISTS". The screens turn the code into a sentence.
export class BackendError extends Error {
  code: string;
  status: number;
  constructor(code: string, status = 0) {
    super(code);
    this.name = 'BackendError';
    this.code = code;
    this.status = status;
  }
}

export const errorCode = (error: unknown) => (error instanceof BackendError ? error.code : 'UNKNOWN');

const AUTH_URL = 'https://identitytoolkit.googleapis.com/v1/accounts';
const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const SESSION_KEY = 'matrixspace-session-v1';
const REFRESH_MARGIN_MS = 60_000; // ask for a new pass a minute before the old one runs out

// Answers from Google that mean for sure "this saved sign-in is no longer good" (the account was
// removed or switched off, or its password was changed). Anything else, such as a busy server or a
// strange answer, does not sign anybody out.
export const SIGNED_OUT_CODES = [
  'TOKEN_EXPIRED',
  'USER_DISABLED',
  'USER_NOT_FOUND',
  'INVALID_REFRESH_TOKEN',
  'INVALID_GRANT_TYPE',
  'MISSING_REFRESH_TOKEN',
];

const KEY_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
const DATABASE_PATTERN = /^https:\/\/[a-z0-9.-]+\.(firebasedatabase\.app|firebaseio\.com)$/i;
// What an account id ("localId") from Firebase looks like.
export const UID_PATTERN = /^[A-Za-z0-9]{20,36}$/;
const SEGMENT_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

// Google's answer to a failed sign-in call is {"error": {"message": "EMAIL_EXISTS"}}, sometimes
// followed by words: "WEAK_PASSWORD : Password should be at least 6 characters".
function authErrorCode(json: unknown, status: number): string {
  const error = (json as { error?: { message?: unknown } } | null)?.error;
  const message = typeof error?.message === 'string' ? error.message : '';
  if (/api key/i.test(message)) return 'API_KEY_INVALID';
  if (/^requests from (referer|ip|android|ios)/i.test(message)) return 'API_KEY_BLOCKED';
  const first = message.split(/[\s:]/)[0];
  if (/^[A-Z][A-Z_]+$/.test(first)) return first;
  return status >= 500 || status === 429 ? 'SERVER' : 'UNKNOWN'; // a busy or broken server, not a "no"
}

// The database answers a failed call with {"error": "Permission denied"} and a status number.
function databaseErrorCode(status: number, json: unknown): string {
  const text = typeof (json as { error?: unknown } | null)?.error === 'string' ? (json as { error: string }).error : '';
  if (status === 401 || status === 403) {
    if (/expired/i.test(text)) return 'AUTH_EXPIRED';
    if (/permission denied/i.test(text)) return 'PERMISSION_DENIED';
    return 'AUTH_INVALID';
  }
  if (status === 404) return 'DB_NOT_FOUND';
  if (status === 400 && /index/i.test(text)) return 'INDEX_MISSING';
  if (status >= 500) return 'SERVER';
  return 'DB_ERROR';
}

// undefined = the answer was not JSON; null = there was no answer text.
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Paths are built from ids that may come from a link someone typed, so check every piece.
function safePath(path: string) {
  const parts = path.split('/');
  if (!parts.every((part) => SEGMENT_PATTERN.test(part))) throw new BackendError('BAD_PATH');
  return parts.join('/');
}

type Session = { uid: string; refreshToken: string; idToken: string; expiresAt: number };

export function makeBackend(options: BackendOptions) {
  const doFetch: typeof fetch = options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const apiKey = options.apiKey.trim();
  const databaseUrl = options.databaseUrl.trim().replace(/\/+$/, '');
  const ready = KEY_PATTERN.test(apiKey) && DATABASE_PATTERN.test(databaseUrl);

  const memory = new Map<string, string>();
  const storage: Storage = options.storage ?? {
    get: async (key) => memory.get(key) ?? null,
    set: async (key, value) => void memory.set(key, value),
    remove: async (key) => void memory.delete(key),
  };

  let session: Session | null = null;
  let refreshing: Promise<string> | null = null;

  // One web request, with a time limit. A request that cannot even leave the phone is "NETWORK".
  async function send(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await doFetch(url, { ...init, signal: controller.signal });
    } catch {
      throw new BackendError('NETWORK');
    } finally {
      clearTimeout(timer);
    }
  }

  async function authCall(method: 'signUp' | 'signInWithPassword', body: Record<string, unknown>) {
    if (!ready) throw new BackendError('NOT_CONFIGURED');
    const response = await send(`${AUTH_URL}:${method}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await readBody(response);
    if (!response.ok) throw new BackendError(authErrorCode(json, response.status), response.status);
    if (!json || typeof json !== 'object') throw new BackendError('BAD_RESPONSE', response.status);
    return json as Record<string, unknown>;
  }

  async function begin(json: Record<string, unknown>) {
    const { localId, idToken, refreshToken, expiresIn } = json;
    if (typeof localId !== 'string' || !UID_PATTERN.test(localId)) throw new BackendError('BAD_RESPONSE');
    if (typeof idToken !== 'string' || typeof refreshToken !== 'string' || !idToken || !refreshToken) {
      throw new BackendError('BAD_RESPONSE');
    }
    const seconds = Number(expiresIn);
    session = { uid: localId, idToken, refreshToken, expiresAt: now() + (Number.isFinite(seconds) ? seconds : 3600) * 1000 };
    await storage.set(SESSION_KEY, JSON.stringify({ uid: localId, refreshToken })).catch(() => {});
    return localId;
  }

  // Trades the long-lasting "refresh key" for a fresh one-hour pass (the ID token).
  async function refresh(): Promise<string> {
    if (!session) throw new BackendError('NOT_SIGNED_IN');
    const current = session;
    const response = await send(`${TOKEN_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(current.refreshToken)}`,
    });
    const json = (await readBody(response)) as Record<string, unknown> | null | undefined;
    if (!response.ok) throw new BackendError(authErrorCode(json, response.status), response.status);
    if (session !== current) throw new BackendError('NOT_SIGNED_IN'); // signed out (or in as someone else) while waiting
    const idToken = json?.id_token;
    const refreshToken = json?.refresh_token;
    if (typeof idToken !== 'string' || !idToken || typeof refreshToken !== 'string' || !refreshToken) {
      throw new BackendError('BAD_RESPONSE', response.status);
    }
    const seconds = Number(json?.expires_in);
    session = { ...current, idToken, refreshToken, expiresAt: now() + (Number.isFinite(seconds) ? seconds : 3600) * 1000 };
    if (refreshToken !== current.refreshToken) {
      await storage.set(SESSION_KEY, JSON.stringify({ uid: current.uid, refreshToken })).catch(() => {});
    }
    return idToken;
  }

  // The pass to show the database. Two screens asking at once share one request.
  async function token(): Promise<string> {
    if (!session) throw new BackendError('NOT_SIGNED_IN');
    if (session.expiresAt - now() > REFRESH_MARGIN_MS) return session.idToken;
    refreshing ??= refresh().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function database(method: 'GET' | 'PUT' | 'PATCH' | 'DELETE', path: string, value?: unknown): Promise<unknown> {
    if (!ready) throw new BackendError('NOT_CONFIGURED');
    const clean = safePath(path);
    for (let attempt = 0; ; attempt++) {
      const idToken = await token();
      const quiet = method === 'GET' ? '' : '&print=silent'; // writes need no copy of the data back
      const response = await send(`${databaseUrl}/${clean}.json?auth=${encodeURIComponent(idToken)}${quiet}`, {
        method,
        ...(value === undefined ? {} : { body: JSON.stringify(value) }),
      });
      const json = await readBody(response);
      if (response.ok) {
        if (method !== 'GET') return null;
        if (json === undefined) throw new BackendError('BAD_RESPONSE', response.status);
        return json;
      }
      const code = databaseErrorCode(response.status, json);
      if (code === 'AUTH_EXPIRED' && attempt === 0 && session) {
        session.expiresAt = 0; // the pass ran out sooner than we thought (a wrong clock): get a new one and try once more
        continue;
      }
      throw new BackendError(code, response.status);
    }
  }

  return {
    ready,

    // Who is signed in to the online service right now (null = nobody).
    uid: () => session?.uid ?? null,

    // Makes a new account. Returns its id. Throws BackendError, for example "EMAIL_EXISTS".
    async signUp(email: string, password: string) {
      return begin(await authCall('signUp', { email, password, returnSecureToken: true }));
    },

    async signIn(email: string, password: string) {
      return begin(await authCall('signInWithPassword', { email, password, returnSecureToken: true }));
    },

    // After the app was closed: use the saved key to be signed in again. Returns the id, or null if
    // nobody was signed in. A sure "no" (the account is gone) forgets the key; no internet does not.
    async restore(): Promise<string | null> {
      if (!ready) return null;
      let saved: { uid: string; refreshToken: string } | null = null;
      try {
        const parsed = JSON.parse((await storage.get(SESSION_KEY).catch(() => null)) ?? 'null');
        if (parsed && typeof parsed.uid === 'string' && UID_PATTERN.test(parsed.uid) && typeof parsed.refreshToken === 'string') {
          saved = { uid: parsed.uid, refreshToken: parsed.refreshToken };
        }
      } catch {
        saved = null;
      }
      if (!saved) return null;
      const mine: Session = { uid: saved.uid, refreshToken: saved.refreshToken, idToken: '', expiresAt: 0 };
      session = mine;
      try {
        await token();
        return saved.uid;
      } catch (error) {
        if (SIGNED_OUT_CODES.includes(errorCode(error)) && session === mine) {
          session = null;
          await storage.remove(SESSION_KEY).catch(() => {});
        }
        throw error;
      }
    },

    async signOut() {
      session = null;
      refreshing = null;
      await storage.remove(SESSION_KEY).catch(() => {});
    },

    // Database. Paths look like "profiles/abc123". Missing data comes back as null.
    get: (path: string) => database('GET', path),
    async put(path: string, value: unknown) {
      await database('PUT', path, value);
    },
    async patch(path: string, value: Record<string, unknown>) {
      await database('PATCH', path, value);
    },
    async remove(path: string) {
      await database('DELETE', path);
    },
  };
}

export type Backend = ReturnType<typeof makeBackend>;
