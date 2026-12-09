// src/components/AnalyticsCharts.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';
import { AnalyticsChartSpec } from '../types/models';

interface Props {
  spec: AnalyticsChartSpec;
  compact?: boolean;
}

const DEFAULT_PALETTE = [
  COLORS.accent,
  COLORS.ocean,
  COLORS.warning,
  COLORS.danger,
  COLORS.success,
  COLORS.primary,
];

export default function AnalyticsChartCard({ spec, compact = false }: Props) {
  const maxVal = Math.max(
    1,
    ...spec.items.map((i) => Math.max(i.value, i.secondaryValue ?? 0))
  );
  const totalVal = Math.max(
    1,
    spec.items.reduce((sum, i) => sum + Math.max(0, i.value), 0)
  );
  const unit = spec.unit || '';

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.header}>
        <Text style={[styles.title, compact && { fontSize: 12.5 }]}>{spec.title}</Text>
        {!!spec.subtitle && (
          <Text style={[styles.subtitle, compact && { fontSize: 10 }]}>{spec.subtitle}</Text>
        )}
      </View>

      {spec.items.length === 0 ? (
        <Text style={styles.emptyText}>Bu grafik için henüz veri bulunmuyor.</Text>
      ) : spec.type === 'bar' ? (
        <View style={[styles.barContainer, compact && { height: 112 }]}>
          {spec.items.map((item, idx) => {
            const pct = Math.max(6, Math.round((item.value / maxVal) * 100));
            const color = item.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
            return (
              <View key={`${item.label}-${idx}`} style={styles.barCol}>
                <Text style={styles.barValue} numberOfLines={1}>
                  {item.value}
                  {unit}
                </Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { height: `${pct}%`, backgroundColor: color }]} />
                </View>
                <Text style={styles.barLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>
      ) : spec.type === 'horizontal_bar' ? (
        <View style={{ gap: compact ? 8 : 10 }}>
          {spec.items.map((item, idx) => {
            const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
            const color = item.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
            return (
              <View key={`${item.label}-${idx}`}>
                <View style={styles.hRowTop}>
                  <Text style={styles.hLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={styles.hVal}>
                    {item.value.toLocaleString()}
                    {unit}
                    {item.subtitle ? ` (${item.subtitle})` : ''}
                  </Text>
                </View>
                <View style={styles.hTrack}>
                  <View style={[styles.hFill, { width: `${pct}%`, backgroundColor: color }]} />
                </View>
              </View>
            );
          })}
        </View>
      ) : spec.type === 'comparison' ? (
        <View style={{ gap: 10 }}>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>{spec.primaryLabel || 'Birincil'}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.accent }]} />
              <Text style={styles.legendText}>{spec.secondaryLabel || 'İkincil'}</Text>
            </View>
          </View>
          {spec.items.map((item, idx) => {
            const primary = Math.max(0, item.value);
            const secondary = Math.max(0, item.secondaryValue ?? Math.max(0, 100 - primary));
            const sum = Math.max(1, primary + secondary);
            const pPct = Math.round((primary / sum) * 100);
            const sPct = 100 - pPct;
            return (
              <View key={`${item.label}-${idx}`}>
                <View style={styles.hRowTop}>
                  <Text style={styles.hLabel}>{item.label}</Text>
                  <Text style={styles.hVal}>
                    %{pPct} / %{sPct}
                    {item.subtitle ? ` • ${item.subtitle}` : ''}
                  </Text>
                </View>
                <View style={styles.splitTrack}>
                  <View style={[styles.splitPrimary, { width: `${pPct}%` }]} />
                  <View style={[styles.splitSecondary, { width: `${sPct}%` }]} />
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View>
          {/* Multi-segment distribution bar */}
          <View style={styles.distTrack}>
            {spec.items.map((item, idx) => {
              const pct = (Math.max(0, item.value) / totalVal) * 100;
              if (pct <= 0) return null;
              const color = item.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              return (
                <View
                  key={`${item.label}-${idx}`}
                  style={[styles.distSeg, { width: `${pct}%`, backgroundColor: color }]}
                />
              );
            })}
          </View>
          <View style={styles.distLegendGrid}>
            {spec.items.map((item, idx) => {
              const pct = Math.round((Math.max(0, item.value) / totalVal) * 100);
              const color = item.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              return (
                <View key={`${item.label}-${idx}`} style={styles.distLegendChip}>
                  <View style={[styles.legendDot, { backgroundColor: color }]} />
                  <Text style={styles.distChipText}>
                    {item.label}: <Text style={{ color: COLORS.textPrimary, fontWeight: '700' }}>{item.value}{unit}</Text> (%{pct})
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  cardCompact: {
    backgroundColor: COLORS.bgDark,
    borderRadius: 12,
    padding: 11,
    marginTop: 8,
    marginBottom: 2,
  },
  header: {
    marginBottom: 10,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 136,
    gap: 8,
    paddingTop: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barValue: {
    color: COLORS.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: '72%',
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    marginTop: 5,
    fontWeight: '600',
  },
  hRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  hLabel: {
    color: COLORS.textPrimary,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  hVal: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  hTrack: {
    height: 7,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 4,
    overflow: 'hidden',
  },
  hFill: {
    height: '100%',
    borderRadius: 4,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  splitTrack: {
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.bgCardSubtle,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  splitPrimary: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  splitSecondary: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  distTrack: {
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.bgCardSubtle,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
  },
  distSeg: {
    height: '100%',
  },
  distLegendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  distLegendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bgCardSubtle,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  distChipText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
  },
});
