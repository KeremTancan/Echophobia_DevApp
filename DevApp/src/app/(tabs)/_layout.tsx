// src/app/(tabs)/_layout.tsx
import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Genel Bakış',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrapper, focused && styles.iconActive]}>
              <Ionicons name={focused ? 'grid' : 'grid-outline'} size={20} color={typeof color === 'string' ? color : COLORS.textMuted} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="steam"
        options={{
          title: 'Steam',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrapper, focused && styles.iconActive]}>
              <Ionicons name="logo-steam" size={20} color={typeof color === 'string' ? color : COLORS.textMuted} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="telemetry"
        options={{
          title: 'Telemetri',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrapper, focused && styles.iconActive]}>
              <Ionicons name={focused ? 'pulse' : 'pulse-outline'} size={20} color={typeof color === 'string' ? color : COLORS.textMuted} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="copilot"
        options={{
          title: 'AI Copilot',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrapper, focused && styles.iconActive]}>
              <Ionicons name={focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'} size={20} color={typeof color === 'string' ? color : COLORS.textMuted} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Araçlar',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrapper, focused && styles.iconActive]}>
              <Ionicons name={focused ? 'options' : 'options-outline'} size={20} color={typeof color === 'string' ? color : COLORS.textMuted} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.bgDark,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    height: 60,
    paddingBottom: 6,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  iconWrapper: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  iconActive: {
    backgroundColor: COLORS.accentSoft,
  },
});
