import { useColorScheme } from 'react-native';

import type { AttendanceStatus } from '@/data/types';

// Change the app's colours here.
export const Colors = {
  light: { background: '#f4f5f7', card: '#ffffff', border: '#dcdee3', text: '#111111', mutedText: '#5b606b', tint: '#1668c7' },
  dark: { background: '#000000', card: '#17181a', border: '#33353a', text: '#ffffff', mutedText: '#b0b4ba', tint: '#2f81d6' },
};

// The four attendance colours from the group's plan.
export const STATUS_STYLE: Record<AttendanceStatus, { label: string; color: string; textColor: string }> = {
  present: { label: 'Present', color: '#1e7e34', textColor: '#ffffff' },
  pending: { label: 'Pending verification', color: '#ffc107', textColor: '#111111' },
  absent: { label: 'Absent', color: '#c62828', textColor: '#ffffff' },
  mc: { label: 'MC submitted', color: '#1565c0', textColor: '#ffffff' },
};

export function useColors() {
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' ? 'dark' : 'light'];
}
