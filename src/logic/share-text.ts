import { Platform, Share } from 'react-native';

export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed';

// Opens the phone's share sheet. Where there is none (some web browsers), copies the text instead.
export async function shareText(message: string): Promise<ShareOutcome> {
  try {
    await Share.share({ message });
    return 'shared';
  } catch (error) {
    // Closing the share sheet without sending is not a problem.
    if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(message);
        return 'copied';
      } catch {
        // fall through: the person copies it by hand
      }
    }
    return 'failed';
  }
}
