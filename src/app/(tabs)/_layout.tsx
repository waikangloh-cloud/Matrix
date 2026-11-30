import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useColors } from '@/constants/colors';
import { useApp } from '@/data/store';

function tabIcon(name: SymbolViewProps['name']) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <SymbolView name={name} tintColor={color} size={size} />;
  };
}

// The bottom tab bar. Students and lecturers see slightly different tabs.
export default function TabLayout() {
  const colors = useColors();
  const { user } = useApp();
  const isStudent = user?.role === 'student';

  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.tint }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Timetable',
          tabBarIcon: tabIcon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }),
        }}
      />
      <Tabs.Protected guard={isStudent}>
        <Tabs.Screen
          name="attendance"
          options={{
            title: 'Records',
            tabBarIcon: tabIcon({ ios: 'checklist', android: 'checklist', web: 'checklist' }),
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="mc"
        options={{
          title: isStudent ? 'MC & Absence' : 'MC Letters',
          tabBarIcon: tabIcon({ ios: 'doc.text.fill', android: 'description', web: 'description' }),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: tabIcon({ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }),
        }}
      />
    </Tabs>
  );
}
