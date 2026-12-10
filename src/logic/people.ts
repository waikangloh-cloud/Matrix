// Helpers about people.
import type { Role, User } from '@/data/types';

import { UID_PATTERN } from '../backend/firebase';

// A matric no. or lecturer code: letters, digits and "-", 4 to 20 characters, written in capitals.
export const ID_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{3,19}$/;

// What to show next to a person's name: the matric no. / lecturer code of an online account, the email of
// a Google account, or the demo id.
export const personTag = (person: User) => person.matric ?? (person.source === 'google' ? person.email : person.id);

// What kind of account this is, in words, for the Account screen.
export function accountLabel(user: User) {
  if (user.source === 'online') return `${user.role === 'lecturer' ? 'Lecturer code' : 'Matric no.'} ${user.matric ?? ''}`.trim();
  if (user.source === 'google') return 'MOE account';
  return user.id;
}

// An account saved on this phone must still look like one: saved text can be damaged or edited.
export function looksLikeAccount(value: unknown): value is User {
  const u = value as Partial<User> | null;
  if (!u || typeof u.id !== 'string' || typeof u.email !== 'string' || typeof u.name !== 'string') return false;
  if (u.role !== 'student' && u.role !== 'lecturer') return false;
  if (u.className !== undefined && typeof u.className !== 'string') return false;
  if (u.source === 'google') return /^g[0-9a-f]{15}$/.test(u.id);
  if (u.source === 'online') return UID_PATTERN.test(u.id) && typeof u.matric === 'string' && ID_NUMBER_PATTERN.test(u.matric);
  return false;
}

// A class name is typed by the person: tidy it and check it.
export const cleanClassName = (text: string) => text.replace(/\s+/g, ' ').trim().toUpperCase();

// A person's name is typed too, and shown on other people's screens: no hidden characters, one line.
export const cleanPersonName = (text: string) =>
  text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

// Returns what is wrong with the "who are you?" form, or null if it is fine.
export function checkProfileForm(role: Role | null, className: string) {
  if (!role) return 'Choose Student or Lecturer.';
  if (role === 'lecturer') return null;
  const name = cleanClassName(className);
  if (name === '') return 'Write your class, for example F4T17.';
  if (name.length > 20) return 'The class name is too long.';
  if (!/^[A-Z0-9][A-Z0-9 -]*$/.test(name)) return 'Use only letters, numbers, spaces and "-" in the class name.';
  return null;
}
