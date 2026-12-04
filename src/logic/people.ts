// Helpers about people.
import type { Role, User } from '@/data/types';

// What to show next to a person's name: the email of a real MOE account, or the demo id.
export const personTag = (person: User) => (person.source === 'google' ? person.email : person.id);

// A class name is typed by the person: tidy it and check it.
export const cleanClassName = (text: string) => text.replace(/\s+/g, ' ').trim().toUpperCase();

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
