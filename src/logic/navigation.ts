import { router } from 'expo-router';

// Opens a classroom with the Classes tab underneath it, so Back always has somewhere to go.
// (A link can open the app straight on the join screen, with nothing before it.)
export function openClassroom(classroomId: string) {
  if (router.canGoBack()) router.back();
  else router.replace('/');
  router.push({ pathname: '/classroom/[id]', params: { id: classroomId } });
}
