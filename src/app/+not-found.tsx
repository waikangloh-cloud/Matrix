// Any unknown address goes back to the start screen.
import { Redirect } from 'expo-router';

export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
