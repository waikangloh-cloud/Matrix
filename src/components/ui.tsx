// Small building blocks shared by all screens, so every screen looks the same.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { STATUS_STYLE, useColors } from '@/constants/colors';
import type { AttendanceStatus } from '@/data/types';

type Children = { children: ReactNode };

export function Screen({ children }: Children) {
  const colors = useColors();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, accent }: Children & { accent?: string }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        accent ? { borderLeftColor: accent, borderLeftWidth: 6 } : null,
      ]}>
      {children}
    </View>
  );
}

export function Row({ children }: Children) {
  return <View style={styles.row}>{children}</View>;
}

export function Title({ children }: Children) {
  const colors = useColors();
  return <Text style={[styles.title, { color: colors.text }]}>{children}</Text>;
}

export function Body({ children }: Children) {
  const colors = useColors();
  return <Text style={[styles.body, { color: colors.text }]}>{children}</Text>;
}

export function Muted({ children }: Children) {
  const colors = useColors();
  return <Text style={[styles.muted, { color: colors.mutedText }]}>{children}</Text>;
}

// A small heading above a group of boxes.
export function Label({ children }: Children) {
  const colors = useColors();
  return <Text style={[styles.label, { color: colors.mutedText }]}>{children}</Text>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
};

export function Button({ title, onPress, variant = 'primary', disabled, loading }: ButtonProps) {
  const colors = useColors();
  const main = variant === 'danger' ? STATUS_STYLE.absent.color : colors.tint;
  const filled = variant !== 'secondary';
  const textColor = filled ? '#ffffff' : colors.tint;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: main, backgroundColor: filled ? main : 'transparent' },
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}>
      {loading ? <ActivityIndicator color={textColor} /> : <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: colors.tint, backgroundColor: selected ? colors.tint : 'transparent' }]}>
      <Text style={{ color: selected ? '#ffffff' : colors.tint, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Muted>{label}</Muted>
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]}
        {...input}
      />
    </View>
  );
}

export type Message = { tone: 'ok' | 'warn' | 'error' | 'info'; text: string };

export function Notice({ tone, children }: Children & { tone: Message['tone'] }) {
  const colors = useColors();
  const accent = {
    ok: STATUS_STYLE.present.color,
    warn: STATUS_STYLE.pending.color,
    error: STATUS_STYLE.absent.color,
    info: colors.tint,
  }[tone];
  return (
    <Card accent={accent}>
      <Body>{children}</Body>
    </Card>
  );
}

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const { label, color, textColor } = STATUS_STYLE[status];
  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={[styles.badgeText, { color: textColor }]}>{label}</Text>
    </View>
  );
}

// A small coloured circle: one lecture's status. A grey outline means nothing yet.
export function StatusDot({ status, label }: { status: AttendanceStatus | null; label: string }) {
  const colors = useColors();
  const color = status ? STATUS_STYLE[status].color : colors.border;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.dot, { borderColor: color }, status ? { backgroundColor: color } : null]}
    />
  );
}

// Big counts, one tile for each status.
export function StatusTiles({ counts }: { counts: Record<AttendanceStatus, number> }) {
  return (
    <Row>
      {(Object.keys(STATUS_STYLE) as AttendanceStatus[]).map((status) => {
        const { label, color, textColor } = STATUS_STYLE[status];
        return (
          <View key={status} style={[styles.tile, { backgroundColor: color }]}>
            <Text style={[styles.count, { color: textColor }]}>{counts[status]}</Text>
            <Text style={[styles.tileLabel, { color: textColor }]}>{label}</Text>
          </View>
        );
      })}
    </Row>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { padding: 14, gap: 8, borderRadius: 12, borderWidth: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700' },
  body: { fontSize: 16 },
  muted: { fontSize: 14 },
  label: { fontSize: 13, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 4 },
  button: { minHeight: 48, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  field: { gap: 4 },
  input: { fontSize: 18, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: '#ffffff' },
  badgeText: { fontSize: 13, fontWeight: '700' },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 12, borderRadius: 12 },
  count: { fontSize: 26, fontWeight: '800' },
  tileLabel: { fontSize: 13, fontWeight: '600' },
});
