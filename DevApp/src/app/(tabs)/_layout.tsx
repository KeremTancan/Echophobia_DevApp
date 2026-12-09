// src/app/(tabs)/_layout.tsx
import React from 'react';
import { Tabs } from 'expo-router';
import { COLORS } from '../../constants/theme';
import AnimatedTabBar from '../../components/AnimatedTabBar';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        sceneStyle: { backgroundColor: COLORS.bgDark },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Genel' }} />
      <Tabs.Screen name="steam" options={{ title: 'Steam' }} />
      <Tabs.Screen name="telemetry" options={{ title: 'Telemetri' }} />
      <Tabs.Screen name="copilot" options={{ title: 'Copilot' }} />
      <Tabs.Screen name="more" options={{ title: 'Araçlar' }} />
    </Tabs>
  );
}
