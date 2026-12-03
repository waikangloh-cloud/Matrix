// Lecturer: create a virtual classroom for one subject and one class.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Button, Field, Muted, Row, Screen, Title } from '@/components/ui';
import { useColors } from '@/constants/colors';
import { useApp } from '@/data/store';
import { CLASS_COLORS } from '@/logic/classroom';

export default function NewClassroomScreen() {
  const { createClassroom } = useApp();
  const colors = useColors();
  const [subject, setSubject] = useState('');
  const [className, setClassName] = useState('');
  const [color, setColor] = useState(CLASS_COLORS[0].value);

  function create() {
    const id = createClassroom({ subject, className, color });
    // Replace this screen, so Back does not return to an empty form.
    router.replace({ pathname: '/classroom/[id]', params: { id } });
  }

  return (
    <Screen>
      <Title>New classroom</Title>
      <Muted>One classroom for each subject and class you teach. You add the lectures next.</Muted>
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={60} placeholder="Mathematics Lecture" />
      <Field
        label="Class"
        value={className}
        onChangeText={setClassName}
        maxLength={20}
        autoCapitalize="characters"
        placeholder="F4T17"
      />
      <Muted>Colour</Muted>
      <Row>
        {CLASS_COLORS.map((choice) => (
          <Pressable
            key={choice.value}
            accessibilityRole="button"
            accessibilityLabel={`Colour ${choice.name}`}
            accessibilityState={{ selected: color === choice.value }}
            onPress={() => setColor(choice.value)}
            style={[styles.swatch, { backgroundColor: choice.value, borderColor: color === choice.value ? colors.text : 'transparent' }]}
          />
        ))}
      </Row>
      <Button title="Create classroom" onPress={create} disabled={!subject.trim() || !className.trim()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
});
