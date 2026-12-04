// Sign in with a Google (MOE) account. The phone apps do not have it yet: it works in the web
// app, in google-sign-in.web.ts. This file is what the phone apps use, so they simply do nothing.
import type { GoogleCheck, GoogleReturn } from './google-token';

export function googleSignInReady() {
  return false;
}

export function startGoogleSignIn(resume?: string) {
  void resume;
  return false;
}

export function peekGoogleReturn(): GoogleReturn {
  return { kind: 'none' };
}

export function clearGoogleReturn() {}

export function googleFlowInProgress() {
  return false;
}

export function forgetGoogleFlow() {}

export async function finishGoogleSignIn(idToken: string): Promise<GoogleCheck> {
  void idToken;
  return { ok: false, message: 'Sign in with an MOE account works in the web app.' };
}

export function emailInToken(idToken: string): string | null {
  void idToken;
  return null;
}

export async function copyToClipboard(text: string) {
  void text;
  return false;
}
