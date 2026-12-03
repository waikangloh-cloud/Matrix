import { router, useCanGoBack } from 'expo-router';

import { Button } from './ui';

// A screen can be opened on its own, for example after reloading the page, with no Back button.
// Then this button is the way home. useCanGoBack() keeps the answer up to date as the screens change.
export function HomeLink() {
  const canGoBack = useCanGoBack();
  if (canGoBack) return null;
  return <Button variant="secondary" title="Go to home" onPress={() => router.replace('/')} />;
}
