// Student: attendance records.
import { StyleSheet, Text, View } from 'react-native';

import { Body, Card, Muted, Row, Screen, StatusBadge, Title } from '@/components/ui';
import { STATUS_STYLE } from '@/constants/colors';
import { LECTURES } from '@/data/sample-data';
import { useApp } from '@/data/store';
import type { AttendanceRecord, AttendanceStatus } from '@/data/types';
import { formatDate } from '@/logic/dates';
import { summarise } from '@/logic/records';

const lectureOf = (record: AttendanceRecord) => LECTURES.find((l) => l.id === record.lectureId);

// Newest day first; within a day, in class order.
function byNewest(a: AttendanceRecord, b: AttendanceRecord) {
  return b.date.localeCompare(a.date) || (lectureOf(a)?.start ?? '').localeCompare(lectureOf(b)?.start ?? '');
}

export default function RecordsScreen() {
  const { user, data } = useApp();
  if (!user) return null;

  const mine = data.records.filter((r) => r.studentId === user.id).sort(byNewest);
  const { counts, rate } = summarise(mine);

  return (
    <Screen>
      <Card>
        <Title>{rate === null ? 'No rate yet' : `${rate}% attendance`}</Title>
        <Muted>Present ÷ (present + absent). MC and pending classes are not counted.</Muted>
      </Card>

      <Row>
        {(Object.keys(STATUS_STYLE) as AttendanceStatus[]).map((status) => {
          const { label, color, textColor } = STATUS_STYLE[status];
          return (
            <View key={status} style={[styles.tile, { backgroundColor: color }]}>
              <Text style={[styles.count, { color: textColor }]}>{counts[status]}</Text>
              <Text style={[styles.label, { color: textColor }]}>{label}</Text>
            </View>
          );
        })}
      </Row>

      {mine.length === 0 && <Muted>No records yet.</Muted>}
      {mine.map((record) => (
        <Card key={`${record.lectureId}-${record.date}`} accent={STATUS_STYLE[record.status].color}>
          <Body>{lectureOf(record)?.subject}</Body>
          <Muted>
            {formatDate(record.date)} · {lectureOf(record)?.start}
          </Muted>
          <StatusBadge status={record.status} />
          {record.note && <Muted>{record.note}</Muted>}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: '45%', padding: 12, borderRadius: 12 },
  count: { fontSize: 26, fontWeight: '800' },
  label: { fontSize: 13, fontWeight: '600' },
});
