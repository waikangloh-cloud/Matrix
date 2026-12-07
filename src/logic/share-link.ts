// Classroom <-> link. The classroom's details travel inside the link itself, so students can
// join without a server. (With a database, the link would hold only a short classroom id.)
//
// A link looks like  https://site/join?c=XXXX  where XXXX is the classroom written as JSON
// and then as URL-safe text ("base64url"). A link is typed or edited by anyone, so everything
// read back from it is checked before it is used.
import type { Classroom, Lecture } from '@/data/types';

import { lectureNumber, MAX_LECTURES } from './classroom';
import { isDateKey, isTime } from './dates';
import { siteAddress } from './site-address';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Text -> bytes (UTF-8), so names with symbols such as "–" survive.
function toBytes(text: string) {
  const escaped = encodeURIComponent(text); // "–" becomes "%E2%80%93"
  const bytes: number[] = [];
  for (let i = 0; i < escaped.length; i++) {
    if (escaped[i] === '%') {
      bytes.push(parseInt(escaped.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(escaped.charCodeAt(i));
    }
  }
  return bytes;
}

function fromBytes(bytes: number[]) {
  return decodeURIComponent(bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''));
}

// Every 3 bytes become 4 characters.
function encodeBytes(bytes: number[]) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(chunk >> 18) & 63] + ALPHABET[(chunk >> 12) & 63];
    if (i + 1 < bytes.length) out += ALPHABET[(chunk >> 6) & 63];
    if (i + 2 < bytes.length) out += ALPHABET[chunk & 63];
  }
  return out;
}

function decodeBytes(code: string) {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const character of code) {
    const index = ALPHABET.indexOf(character);
    if (index < 0) throw new Error('Not a link code');
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return bytes;
}

// The short form that goes into the link. Venues are listed once, then lectures point to them.
type Payload = {
  v: 1;
  i: string; // classroom id
  s: string; // subject
  c: string; // class
  k: string; // colour
  l: string; // lecturer id
  n: string; // lecturer name
  x: string; // secret for the attendance code
  h: [number, number] | null; // hall: latitude, longitude
  r: number; // revision
  u: string[]; // venues
  d: [number, string, string, string, number][]; // lectures: number, date, start, end, venue number
};

export function encodeClassroom(classroom: Classroom) {
  const venues = [...new Set(classroom.lectures.map((l) => l.venue))];
  const payload: Payload = {
    v: 1,
    i: classroom.id,
    s: classroom.subject,
    c: classroom.className,
    k: classroom.color,
    l: classroom.lecturerId,
    n: classroom.lecturerName,
    x: classroom.secret,
    h: classroom.hall ? [classroom.hall.latitude, classroom.hall.longitude] : null,
    r: classroom.rev,
    u: venues,
    d: classroom.lectures.map((l) => [lectureNumber(l.id), l.date, l.start, l.end, venues.indexOf(l.venue)]),
  };
  return encodeBytes(toBytes(JSON.stringify(payload)));
}

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= max;
const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

// Returns the classroom inside a link code, or null if the code is damaged or not ours.
export function decodeClassroom(code: string): Classroom | null {
  try {
    if (code.length > 12_000) return null;
    const p = JSON.parse(fromBytes(decodeBytes(code))) as Partial<Payload> | null;
    if (!p || p.v !== 1) return null;

    if (typeof p.i !== 'string' || !/^[a-z0-9-]{3,24}$/.test(p.i)) return null;
    if (!isText(p.s, 60) || !isText(p.c, 20) || !isText(p.n, 60)) return null;
    if (typeof p.k !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.k)) return null;
    if (typeof p.l !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(p.l)) return null; // a demo id (L001) or an online account id (28 characters)
    if (typeof p.x !== 'string' || !/^[a-z0-9]{6,32}$/i.test(p.x)) return null;
    if (!isInt(p.r, 0, 1_000_000)) return null;

    let hall: Classroom['hall'] = null;
    if (p.h !== null && p.h !== undefined) {
      if (!Array.isArray(p.h) || p.h.length !== 2) return null;
      const [latitude, longitude] = p.h;
      if (!isCoordinate(latitude, 90) || !isCoordinate(longitude, 180)) return null;
      hall = { latitude, longitude };
    }

    if (!Array.isArray(p.u) || p.u.length > MAX_LECTURES || !p.u.every((v) => isText(v, 60))) return null;
    if (!Array.isArray(p.d) || p.d.length > MAX_LECTURES) return null;

    const lectures: Lecture[] = [];
    const seen = new Set<number>();
    for (const row of p.d) {
      if (!Array.isArray(row) || row.length !== 5) return null;
      const [number, date, start, end, venue] = row;
      if (!isInt(number, 1, 99_999) || seen.has(number)) return null;
      if (typeof date !== 'string' || !isDateKey(date)) return null;
      if (typeof start !== 'string' || !isTime(start) || typeof end !== 'string' || !isTime(end) || end <= start) return null;
      if (!isInt(venue, 0, p.u.length - 1)) return null;
      seen.add(number);
      lectures.push({ id: `${p.i}-${number}`, date, start, end, venue: p.u[venue] });
    }

    return {
      id: p.i,
      subject: p.s.trim(),
      className: p.c.trim(),
      color: p.k,
      lecturerId: p.l,
      lecturerName: p.n.trim(),
      secret: p.x,
      hall,
      lectures,
      studentIds: [],
      rev: p.r,
    };
  } catch {
    return null; // damaged text, or not JSON
  }
}

export function classroomLink(classroom: Classroom) {
  return `${siteAddress()}/join?c=${encodeClassroom(classroom)}`;
}

// Finds the link code in whatever a student pasted: the whole link, the whole message
// that came with it, or just the code.
export function linkCodeFrom(text: string) {
  const trimmed = text.trim();
  const inLink = trimmed.match(/[?&]c=([A-Za-z0-9_-]+)/);
  if (inLink) return inLink[1];
  return /^[A-Za-z0-9_-]{20,}$/.test(trimmed) ? trimmed : null;
}
