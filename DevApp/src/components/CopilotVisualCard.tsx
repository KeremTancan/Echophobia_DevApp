// src/components/CopilotVisualCard.tsx
import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { COLORS } from '../constants/theme';
import {
  CopilotVisualPayload,
  CopilotBarChartVisual,
  CopilotTableVisual,
  CopilotMetricCardsVisual,
} from '../types/models';

interface Props {
  visual: CopilotVisualPayload;
}

const DEFAULT_BAR_COLORS = [
  COLORS.accent,
  COLORS.ocean,
  COLORS.warning,
  COLORS.danger,
  COLORS.success,
  COLORS.primary,
];

function getToneColor(tone?: string) {
  switch (tone) {
    case 'danger':
      return { fg: COLORS.danger, bg: COLORS.dangerSoft };
    case 'success':
      return { fg: COLORS.success, bg: COLORS.successSoft };
    case 'warning':
      return { fg: COLORS.warning, bg: COLORS.warningSoft };
    default:
      return { fg: COLORS.accent, bg: COLORS.accentSoft };
  }
}

function BarChartBlock({ visual }: { visual: CopilotBarChartVisual }) {
  const data = visual.data || [];
  const unit = visual.unit || '';
  const maxVal = Math.max(1, ...data.map((d) => Math.max(0, d.value)));
  const useVertical = data.length > 0 && data.length <= 6 && data.every((d) => d.label.length <= 6);

  const formatVal = (v: number) => (unit === '%' ? `%${v}` : unit ? `${v} ${unit}` : `${v}`);

  if (useVertical) {
    return (
      <View style={styles.vBarRow}>
        {data.map((item, idx) => {
          const pct = Math.max(8, Math.round((Math.max(0, item.value) / maxVal) * 100));
          const color = item.color || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
          return (
            <View key={`${item.label}-${idx}`} style={styles.vBarCol}>
              <Text style={styles.vBarVal} numberOfLines={1}>
                {formatVal(item.value)}
              </Text>
              <View style={styles.vBarTrack}>
                <View style={[styles.vBarFill, { height: `${pct}%`, backgroundColor: color }]} />
              </View>
              <Text style={styles.vBarLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>
    );
  }

  return (
    <View style={{ gap: 9 }}>
      {data.map((item, idx) => {
        const pct = Math.max(5, Math.round((Math.max(0, item.value) / maxVal) * 100));
        const color = item.color || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
        return (
          <View key={`${item.label}-${idx}`}>
            <View style={styles.hRowTop}>
              <Text style={styles.hLabel} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.hVal}>{formatVal(item.value)}</Text>
            </View>
            <View style={styles.hTrack}>
              <View style={[styles.hFill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TableBlock({ visual }: { visual: CopilotTableVisual }) {
  const headers = visual.headers || [];
  const rows = visual.rows || [];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.tableWrap}>
        <View style={styles.tableHeaderRow}>
          {headers.map((h, i) => (
            <Text
              key={`h-${i}`}
              style={[
                styles.tableHeaderCell,
                i === 0 ? { minWidth: 46 } : i === 1 ? { minWidth: 138 } : { minWidth: 74 },
              ]}
            >
              {h}
            </Text>
          ))}
        </View>
        {rows.map((row, rIdx) => (
          <View
            key={`r-${rIdx}`}
            style={[styles.tableRow, rIdx % 2 === 1 && styles.tableRowAlt]}
          >
            {row.map((cell, cIdx) => (
              <Text
                key={`c-${rIdx}-${cIdx}`}
                style={[
                  styles.tableCell,
                  cIdx === 0
                    ? { minWidth: 46, color: COLORS.accent, fontWeight: '700' }
                    : cIdx === 1
                    ? { minWidth: 138, color: COLORS.textPrimary }
                    : { minWidth: 74, color: COLORS.textSecondary },
                ]}
              >
                {cell}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function MetricCardsBlock({ visual }: { visual: CopilotMetricCardsVisual }) {
  const cards = visual.cards || [];
  return (
    <View style={styles.cardsGrid}>
      {cards.map((c, idx) => {
        const tone = getToneColor(c.tone);
        return (
          <View key={`${c.label}-${idx}`} style={styles.kpiBox}>
            <View style={[styles.kpiDot, { backgroundColor: tone.bg }]}>
              <View style={[styles.kpiDotInner, { backgroundColor: tone.fg }]} />
            </View>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              {c.label}
            </Text>
            <Text style={[styles.kpiValue, { color: tone.fg }]} numberOfLines={1}>
              {c.value}
            </Text>
            {!!c.subtitle && (
              <Text style={styles.kpiSub} numberOfLines={1}>
                {c.subtitle}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

export default function CopilotVisualCard({ visual }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{visual.title}</Text>
      {visual.type === 'bar_chart' && <BarChartBlock visual={visual} />}
      {visual.type === 'table' && <TableBlock visual={visual} />}
      {visual.type === 'metric_cards' && <MetricCardsBlock visual={visual} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    padding: 11,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 10,
  },
  vBarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 118,
    gap: 6,
  },
  vBarCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  vBarVal: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 4,
  },
  vBarTrack: {
    width: '72%',
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  vBarFill: {
    width: '100%',
    borderRadius: 6,
  },
  vBarLabel: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 5,
  },
  hRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  hLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  hVal: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  hTrack: {
    height: 8,
    backgroundColor: COLORS.bgCard,
    borderRadius: 4,
    overflow: 'hidden',
  },
  hFill: {
    height: '100%',
    borderRadius: 4,
  },
  tableWrap: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    paddingVertical: 7,
    paddingHorizontal: 8,
    gap: 8,
  },
  tableHeaderCell: {
    color: COLORS.textLight,
    fontSize: 10,
    fontWeight: '700',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6.5,
    paddingHorizontal: 8,
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  tableRowAlt: {
    backgroundColor: COLORS.bgCardSubtle,
  },
  tableCell: {
    fontSize: 10.5,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiBox: {
    width: '47.5%',
    backgroundColor: COLORS.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 9,
  },
  kpiDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  kpiDotInner: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  kpiLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  kpiSub: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    marginTop: 2,
  },
});
