// Register and sign in with a matric no. (students) or a staff no. (lecturers) plus a password.
//
// How it works:
//   - Firebase Authentication wants an email and a password. A matric no. is not an email, so the app
//     turns it into a made-up address: ali12345 becomes ali12345@matrixspace.example. Nothing is ever
//     sent to that address; it is only a name for the account. (So there is no "forgot password"
//     email. The Firebase console can only send one, so the app owner deletes the account there and
//     the person registers again with the same number.)
//   - The person's details (name, role, class) are saved in the database at profiles/<account id>.
//     The rules in database.rules.json let only that person read or write it, check that the number
//     matches the account, and ask for the lecturer code before someone can become a lecturer.
//   - Any phone that signs in with the same number and password gets the same details back.
// The checks and the messages are plain functions, so they can be tested without a phone.
import type { Role, User } from '@/data/types';

import { errorCode, SIGNED_OUT_CODES, type Backend } from '../backend/firebase';
import { checkProfileForm, cleanClassName, cleanPersonName, ID_NUMBER_PATTERN } from './people';

// Must be the same as in database.rules.json.
export const ID_DOMAIN = 'matrixspace.example';

export type RegisterInput = {
  role: Role;
  idNumber: string;
  name: string;
  className: string;
  lecturerCode: string;
  password: string;
  confirm: string;
};

export type OnlineResult = { ok: true; user: User } | { ok: false; message: string };

// What is saved online for one person.
type Profile = { matric: string; name: string; role: Role; className?: string };

// ---- Checking what the person typed ----

const CODE_PATTERN = /^[A-Z0-9-]{4,40}$/;

export const cleanIdNumber = (text: string) => text.replace(/\s+/g, '').toUpperCase();
export const cleanLecturerCode = (text: string) => text.replace(/\s+/g, '').toUpperCase();
export const emailFor = (idNumber: string) => `${cleanIdNumber(idNumber).toLowerCase()}@${ID_DOMAIN}`;

const numberWord = (role?: Role) => (role === 'lecturer' ? 'staff no.' : role === 'student' ? 'matric no.' : 'matric no. or staff no.');

// Returns what is wrong with the number, or null if it is fine.
export function checkIdNumber(text: string, role?: Role) {
  const word = numberWord(role);
  const id = cleanIdNumber(text);
  if (id === '') return `Type your ${word}${word.endsWith('.') ? '' : '.'}`; // "matric no." already ends with a full stop
  if (!ID_NUMBER_PATTERN.test(id)) return `Your ${word} can only have letters, numbers and "-", and must be 4 to 20 characters long.`;
  return null;
}

export function checkPassword(password: string, idNumber: string) {
  if (password.length < 8) return 'The password needs at least 8 characters.';
  if (password.length > 100) return 'The password is too long (100 characters at most).';
  if (password.toUpperCase() === cleanIdNumber(idNumber)) return 'The password must not be your number.';
  return null;
}

export function checkSignInForm(idNumber: string, password: string) {
  return checkIdNumber(idNumber) ?? (password === '' ? 'Type your password.' : null);
}

export function checkRegisterForm(input: RegisterInput) {
  const idProblem = checkIdNumber(input.idNumber, input.role);
  if (idProblem) return idProblem;
  if (cleanPersonName(input.name) === '') return 'Type your full name.';
  if (input.role === 'student') {
    const classProblem = checkProfileForm('student', input.className);
    if (classProblem) return classProblem;
  } else if (!CODE_PATTERN.test(cleanLecturerCode(input.lecturerCode))) {
    return 'Type the lecturer code you were given.';
  }
  const passwordProblem = checkPassword(input.password, input.idNumber);
  if (passwordProblem) return passwordProblem;
  if (input.password !== input.confirm) return 'The two passwords are not the same.';
  return null;
}

// ---- Saying what went wrong in plain words ----

// "account" = making or checking the account; "details" = reading or saving the person's details.
export type Step = 'account' | 'details';

export function describeBackendError(code: string, step: Step, role?: Role) {
  switch (code) {
    case 'NETWORK':
      return 'Could not reach the server. Check your internet and try again.';
    case 'EMAIL_EXISTS':
      return 'That number is already registered. Tap “Sign in”.';
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
    case 'EMAIL_NOT_FOUND':
      return 'Wrong number or password.';
    case 'USER_DISABLED':
      return 'This account has been switched off. Ask the app owner.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many tries. Wait a few minutes and try again.';
    case 'WEAK_PASSWORD':
      return 'That password is too weak. Use at least 8 characters.';
    case 'INVALID_EMAIL':
      return 'That number cannot be used. Use letters and numbers only.';
    case 'OPERATION_NOT_ALLOWED':
      return 'Sign-in is not switched on in Firebase yet (Authentication, Sign-in method, Email/Password). Tell the app owner.';
    case 'API_KEY_INVALID':
    case 'API_KEY_BLOCKED':
      return 'The app’s Firebase key was refused. Tell the app owner.';
    case 'PERMISSION_DENIED':
      if (step === 'details' && role === 'lecturer') return 'The lecturer code is not right.';
      if (step === 'details') return 'The server refused your details. Tell the app owner: the database rules may be missing or wrong.';
      return 'The server did not allow that. Tell the app owner.';
    case 'DB_NOT_FOUND':
      return 'The database address is wrong. Tell the app owner.';
    case 'NOT_CONFIGURED':
      return 'Online sign-in is not set up in this copy of the app yet.';
    case 'SERVER':
      return 'The server had a problem. Try again in a minute.';
    default:
      return `Something went wrong (${code}). Please try again.`;
  }
}

// ---- The details saved online ----

// What the server sends back is not trusted: check its shape and tidy the text.
function readProfile(value: unknown): Profile | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  const matric = typeof p.matric === 'string' ? cleanIdNumber(p.matric) : '';
  const name = typeof p.name === 'string' ? cleanPersonName(p.name) : '';
  if (!ID_NUMBER_PATTERN.test(matric) || name === '') return null;
  if (p.role === 'lecturer') return { matric, name, role: 'lecturer' };
  if (p.role === 'student') {
    return { matric, name, role: 'student', className: typeof p.className === 'string' ? cleanClassName(p.className) : '' };
  }
  return null;
}

// What a new account saves. A lecturer also sends the code; the rules compare it with the real one.
function buildProfile(idNumber: string, input: RegisterInput): Profile & { lecturerCode?: string } {
  const name = cleanPersonName(input.name);
  if (input.role === 'lecturer') {
    return { matric: idNumber, name, role: 'lecturer', lecturerCode: cleanLecturerCode(input.lecturerCode) };
  }
  return { matric: idNumber, name, role: 'student', className: cleanClassName(input.className) };
}

function userFrom(uid: string, profile: Profile): User {
  const user: User = { id: uid, email: emailFor(profile.matric), name: profile.name, role: profile.role, source: 'online', matric: profile.matric };
  if (profile.role === 'student') user.className = profile.className ?? '';
  return user;
}

// ---- Register, sign in, stay signed in ----

const WRONG_PASSWORD_CODES = ['INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND'];

export async function registerOnline(backend: Backend, input: RegisterInput): Promise<OnlineResult> {
  const problem = checkRegisterForm(input);
  if (problem) return { ok: false, message: problem };

  const idNumber = cleanIdNumber(input.idNumber);
  const email = emailFor(idNumber);
  let step: Step = 'account';
  try {
    let uid: string;
    try {
      uid = await backend.signUp(email, input.password);
    } catch (error) {
      if (errorCode(error) !== 'EMAIL_EXISTS') throw error;
      // The number is taken. Maybe this person started registering earlier and stopped half way
      // (for example with a wrong lecturer code): the same password lets them carry on.
      try {
        uid = await backend.signIn(email, input.password);
      } catch (second) {
        if (WRONG_PASSWORD_CODES.includes(errorCode(second))) {
          await backend.signOut();
          return {
            ok: false,
            message: 'That number is already registered with another password. Tap “Sign in”. If it is not yours, tell the app owner.',
          };
        }
        throw second;
      }
    }

    step = 'details';
    const stored = readProfile(await backend.get(`profiles/${uid}`));
    if (stored) return { ok: true, user: userFrom(uid, stored) }; // registered before: this is just a sign-in

    const profile = buildProfile(idNumber, input);
    await backend.put(`profiles/${uid}`, profile);
    return { ok: true, user: userFrom(uid, profile) };
  } catch (error) {
    await backend.signOut(); // never leave a half-finished sign-in behind
    return { ok: false, message: describeBackendError(errorCode(error), step, input.role) };
  }
}

export async function signInOnlineAccount(backend: Backend, idNumber: string, password: string): Promise<OnlineResult> {
  const problem = checkSignInForm(idNumber, password);
  if (problem) return { ok: false, message: problem };

  let step: Step = 'account';
  try {
    const uid = await backend.signIn(emailFor(idNumber), password);
    step = 'details';
    const stored = readProfile(await backend.get(`profiles/${uid}`));
    if (!stored) {
      await backend.signOut();
      return { ok: false, message: 'Your account has no details yet. Tap “Register” and use the same number and password to finish.' };
    }
    return { ok: true, user: userFrom(uid, stored) };
  } catch (error) {
    await backend.signOut();
    return { ok: false, message: describeBackendError(errorCode(error), step) };
  }
}

// When the app opens again: is the saved sign-in still good?
//   none = nobody was signed in online, ok = still signed in,
//   offline = cannot tell right now (no internet, busy server), so stay signed in on this phone,
//   expired = the server no longer knows this account, or its password was changed: sign in again.
export type RestoreResult = { kind: 'none' } | { kind: 'ok'; uid: string } | { kind: 'offline' } | { kind: 'expired' };

export async function restoreOnline(backend: Backend): Promise<RestoreResult> {
  if (!backend.ready) return { kind: 'none' };
  try {
    const uid = await backend.restore();
    return uid ? { kind: 'ok', uid } : { kind: 'none' };
  } catch (error) {
    // Only a sure "no" signs the person out. Anything else (no internet, a busy server) waits for next time.
    return SIGNED_OUT_CODES.includes(errorCode(error)) ? { kind: 'expired' } : { kind: 'offline' };
  }
}
