// "Sign in with MOE account" for the welcome screen. See google-token.ts for how it works.
import { useEffect, useRef, useState } from 'react';

import { useApp } from '@/data/store';
import {
  clearGoogleReturn,
  emailInToken,
  finishGoogleSignIn,
  forgetGoogleFlow,
  googleFlowInProgress,
  googleSignInReady,
  peekGoogleReturn,
  startGoogleSignIn,
} from '@/logic/google-sign-in';
import { findTokenIn, type GoogleCheck } from '@/logic/google-token';

export type GooglePhase =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'error'; message: string }
  // This window did not start the sign-in, so it cannot check the answer: it hands over a code.
  | { kind: 'handoff'; idToken: string; email: string | null };

// What the page was opened with: nothing, an error from Google, or Google's signed answer.
function firstPhase(): GooglePhase {
  const returned = peekGoogleReturn();
  if (returned.kind === 'error') return { kind: 'error', message: returned.message };
  if (returned.kind === 'token') {
    if (googleFlowInProgress()) return { kind: 'checking' };
    // An iPhone Home Screen app opens Google in its own window, which has its own storage.
    // The answer lands in that window, not in the app, so the person carries it over by copy and paste.
    return { kind: 'handoff', idToken: returned.idToken, email: emailInToken(returned.idToken) };
  }
  return { kind: 'idle' };
}

export function useGoogleSignIn() {
  const { signInWithMoe, pendingJoin } = useApp();
  const [phase, setPhase] = useState<GooglePhase>(firstPhase);
  const [started, setStarted] = useState(false); // the person has tapped the button on this screen
  const handled = useRef(false);

  // What to do once Google's answer has been checked: sign in, or say what is wrong.
  function answer(result: GoogleCheck) {
    clearGoogleReturn();
    if (result.ok) {
      signInWithMoe(result.profile, result.resume);
      setPhase({ kind: 'idle' });
    } else {
      setPhase({ kind: 'error', message: result.message });
    }
  }
  const failed = () => answer({ ok: false, message: 'Something went wrong while checking the sign-in. Please try again.' });

  // Runs once, when the screen first opens after Google sent the person back.
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const returned = peekGoogleReturn();
    if (returned.kind === 'error') {
      forgetGoogleFlow();
      clearGoogleReturn();
    } else if (returned.kind === 'token' && googleFlowInProgress()) {
      finishGoogleSignIn(returned.idToken).then(answer, failed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    ready: googleSignInReady(),
    phase,
    started,

    // Sends the person to Google. A classroom link they were opening is remembered, so they come back to it.
    start() {
      if (startGoogleSignIn(pendingJoin ?? undefined)) {
        setStarted(true);
      } else {
        setPhase({
          kind: 'error',
          message: 'This browser would not let MatrixSpace remember the sign-in. Turn off private browsing and try again.',
        });
      }
    },

    // The person pasted the code from the other window.
    checkPasted(text: string) {
      const token = findTokenIn(text);
      if (!token) {
        setPhase({ kind: 'error', message: 'That does not look like a sign-in code. Copy the whole code and paste it again.' });
        return;
      }
      setPhase({ kind: 'checking' });
      finishGoogleSignIn(token).then(answer, failed);
    },

    dismiss() {
      setPhase({ kind: 'idle' });
    },
  };
}
