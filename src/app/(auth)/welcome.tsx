import { router } from 'expo-router';
import { useState } from 'react';

import { backend } from '@/backend';
import { OnlineAuth } from '@/components/online-auth';
import { ProfileForm } from '@/components/profile-form';
import { Body, Button, Card, Field, Muted, Notice, Screen, Title } from '@/components/ui';
import { CONFIG } from '@/constants/config';
import { useApp } from '@/data/store';
import { useGoogleSignIn } from '@/hooks/use-google-sign-in';
import { copyToClipboard } from '@/logic/google-sign-in';

export default function WelcomeScreen() {
  const { newMoe, finishMoeProfile, cancelMoeProfile } = useApp();

  // First time with this MOE account: ask what Google does not know.
  if (newMoe) {
    return (
      <Screen>
        <ProfileForm
          heading="Welcome to MatrixSpace"
          name={newMoe.name}
          email={newMoe.email}
          submitLabel="Continue"
          onSubmit={finishMoeProfile}
          onCancel={cancelMoeProfile}
        />
        <Muted>You can change this later in Account.</Muted>
      </Screen>
    );
  }
  return <SignInOptions />;
}

function SignInOptions() {
  const google = useGoogleSignIn();
  const [pasted, setPasted] = useState('');
  const [wantsCode, setWantsCode] = useState(false);
  const { phase } = google;
  // The box for a sign-in code is for the iPhone app. It opens by itself once Google has been tried.
  const showPaste = wantsCode || google.started || phase.kind === 'error';

  if (phase.kind === 'handoff') {
    return (
      <Screen>
        <Title>MatrixSpace</Title>
        <Handoff idToken={phase.idToken} email={phase.email} onUseHere={google.start} />
      </Screen>
    );
  }

  // The main way in: matric no. (student) or lecturer code (lecturer) and a password. The server remembers
  // the person, so they can sign in on any phone.
  if (backend.ready) {
    return (
      <Screen>
        <Title>MatrixSpace</Title>
        <Muted>Innovating Education for a Better Future · EduSync Technologies</Muted>
        <OnlineAuth />
        {CONFIG.showTestTools && (
          <Button variant="secondary" title="Use a demo account" onPress={() => router.push('/login')} />
        )}
      </Screen>
    );
  }

  // Without the online service (and without a Google Client ID) only the demo accounts exist.
  if (!google.ready) {
    return (
      <Screen>
        <Title>MatrixSpace</Title>
        <Muted>Innovating Education for a Better Future · EduSync Technologies</Muted>
        <Notice tone="info">Online sign-in is not set up in this copy of the app yet. Only the demo accounts work.</Notice>
        <Button title="Use a demo account" onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>MatrixSpace</Title>
      <Muted>Innovating Education for a Better Future · EduSync Technologies</Muted>
      <Body>
        Sign in with your MOE account: the Google account from DELIMa that ends with @{CONFIG.moeDomains[0]}. Your name and
        email come from Google.
      </Body>
      {phase.kind === 'checking' && <Notice tone="info">Checking your MOE account…</Notice>}
      {phase.kind === 'error' && <Notice tone="error">{phase.message}</Notice>}
      <Button title="Sign in with MOE account" onPress={google.start} loading={phase.kind === 'checking'} />
      <Muted>You type your password only on Google’s own page. MatrixSpace never sees it.</Muted>

      {showPaste ? (
        <Card>
          <Title>Signed in on Google but still here?</Title>
          <Muted>
            On an iPhone app, Google can open in its own window. If it shows a sign-in code, copy it, close that window and
            paste the code here.
          </Muted>
          <Field
            label="Paste your sign-in code"
            value={pasted}
            onChangeText={setPasted}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
          />
          <Button
            variant="secondary"
            title="Check code"
            disabled={!pasted.trim() || phase.kind === 'checking'}
            onPress={() => google.checkPasted(pasted)}
          />
        </Card>
      ) : (
        <Button variant="secondary" title="I have a sign-in code" onPress={() => setWantsCode(true)} />
      )}

      {CONFIG.showTestTools && (
        <Button variant="secondary" title="Use a demo account" onPress={() => router.push('/login')} />
      )}
    </Screen>
  );
}

// Shown in the window Google opened, which is not the window that can finish the sign-in.
function Handoff({ idToken, email, onUseHere }: { idToken: string; email: string | null; onUseHere: () => void }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  return (
    <>
      <Notice tone="ok">Google signed you in{email ? ` as ${email}` : ''}. One more step to finish.</Notice>
      <Card>
        <Body>1. Tap “Copy code”.</Body>
        <Body>2. Close this window (tap “Done”) and go back to MatrixSpace.</Body>
        <Body>3. In MatrixSpace, paste it into the box “Paste your sign-in code”. Tap “I have a sign-in code” if you do not see the box.</Body>
      </Card>
      <Button title={copied ? 'Copied' : 'Copy code'} onPress={() => copyToClipboard(idToken).then(setCopied)} />
      {copied === false && (
        <Notice tone="warn">Could not copy by itself. Press and hold the code below, choose Select All, then Copy.</Notice>
      )}
      <Field label="Your sign-in code" value={idToken} readOnly multiline />
      <Muted>
        The code only works in the MatrixSpace that started this sign-in, for a few minutes. Do not send it to anyone.
      </Muted>
      <Button variant="secondary" title="Sign in here instead" onPress={onUseHere} />
    </>
  );
}
