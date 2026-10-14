// src/components/KPICard.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';

interface KPICardProps {
  title: string;
  value: string;
  change?: string;
  isPositive?: boolean;
  iconName: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
}

export default function KPICard({
  title,
  value,
  change,
  isPositive = true,
  iconName,
  iconColor = COLORS.accent,
}: KPICardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.title}>{title}</Text>
        <Ionicons name={iconName} size={15} color={iconColor} />
      </View>

      <Text style={styles.value}>{value}</Text>

      {change && (
        <View style={styles.changeRow}>
          <Text
            style={[
              styles.changeText,
              { color: isPositive ? COLORS.accent : COLORS.danger },
            ]}
          >
            {change}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  value: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  changeRow: {
    marginTop: 6,
  },
  changeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
