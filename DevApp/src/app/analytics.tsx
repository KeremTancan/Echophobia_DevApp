// src/app/analytics.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { COLORS } from '../constants/theme';
import { useGame } from '../context/GameContext';
import { useDevTasks } from '../hooks/useDevTasks';
import { fetchSteamMetrics, SteamMetrics } from '../services/steamService';
import { fetchLiveGameTelemetry, GameTelemetryStats } from '../services/telemetryService';
import AnalyticsChartCard from '../components/AnalyticsCharts';
import { AnalyticsChartSpec } from '../types/models';

type ChartCategory = 'all' | 'telemetry' | 'steam' | 'tasks';

interface CategorizedChart {
  id: string;
  category: Exclude<ChartCategory, 'all'>;
  spec: AnalyticsChartSpec;
}

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const { activeGame, steamworksApiKey } = useGame();
  const { stats: taskStats, refreshTasks } = useDevTasks();

  const [steam, setSteam] = useState<SteamMetrics | null>(null);
  const [telemetry, setTelemetry] = useState<GameTelemetryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ChartCategory>('all');

  const loadAllAnalytics = useCallback(async () => {
    try {
      const [sData, tData] = await Promise.all([
        fetchSteamMetrics(activeGame, steamworksApiKey),
        fetchLiveGameTelemetry(),
      ]);
      setSteam(sData);
      setTelemetry(tData);
    } catch {
      // Hata durumunda mevcut veriyi koru
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeGame, steamworksApiKey]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchSteamMetrics(activeGame, steamworksApiKey),
      fetchLiveGameTelemetry(),
    ])
      .then(([sData, tData]) => {
        if (!active) return;
        setSteam(sData);
        setTelemetry(tData);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeGame, steamworksApiKey]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadAllAnalytics(), refreshTasks()]);
  }, [loadAllAnalytics, refreshTasks]);

  const allCharts = useMemo<CategorizedChart[]>(() => {
    const list: CategorizedChart[] = [];

    if (telemetry) {
      // 1. Harita Bazlı Hunter vs Runner Kazanma Oranı
      list.push({
        id: 'map_balance',
        category: 'telemetry',
        spec: {
          type: 'comparison',
          title: 'Harita Bazlı Rol Dengesi (Hunter vs Runner)',
          subtitle: `Toplam ${telemetry.totalMatches} canlı telemetri karşılaşması`,
          primaryLabel: 'Hunter Zaferi',
          secondaryLabel: 'Runner Kaçışı',
          items: telemetry.maps.map((m) => ({
            label: m.name,
            value: Math.round(m.hunterWinRate),
            secondaryValue: Math.max(0, 100 - Math.round(m.hunterWinRate)),
            subtitle: `${m.matches} maç`,
          })),
        },
      });

      // 2. Maç Süresi Dağılımı
      const buckets = { short: 0, mid: 0, long: 0, extended: 0 };
      telemetry.recentMatches.forEach((m) => {
        const min = m.durationSeconds / 60;
        if (min < 3) buckets.short += 1;
        else if (min < 6) buckets.mid += 1;
        else if (min < 10) buckets.long += 1;
        else buckets.extended += 1;
      });
      list.push({
        id: 'duration_buckets',
        category: 'telemetry',
        spec: {
          type: 'bar',
          title: 'Karşılaşma Süresi Dağılımı',
          subtitle: `Ortalama maç süresi: ${telemetry.avgDurationMinutes} dk`,
          items: [
            { label: '0-3 dk', value: buckets.short, color: COLORS.danger },
            { label: '3-6 dk', value: buckets.mid, color: COLORS.accent },
            { label: '6-10 dk', value: buckets.long, color: COLORS.ocean },
            { label: '10+ dk', value: buckets.extended, color: '#f5a623' },
          ],
        },
      });

      // 3. Etkileşim Özeti (Düşürme vs Kurtarma)
      list.push({
        id: 'combat_metrics',
        category: 'telemetry',
        spec: {
          type: 'distribution',
          title: 'Maç İçi Etkileşim Dağılımı',
          subtitle: `${telemetry.totalSessions} oyuncu oturumu üzerinden`,
          items: [
            { label: 'Hunter Zaferi', value: telemetry.hunterWins, color: COLORS.primary },
            { label: 'Runner Kaçışı', value: telemetry.runnerWins, color: COLORS.accent },
            { label: 'Toplam Düşürme', value: telemetry.totalDowns, color: COLORS.danger },
            { label: 'Toplam Kurtarma', value: telemetry.totalRevives, color: COLORS.ocean },
          ],
        },
      });
    }

    if (steam) {
      // 4. 7 Günlük Wishlist Trendi
      if (steam.trendHistory.length > 0) {
        list.push({
          id: 'steam_wishlist_trend',
          category: 'steam',
          spec: {
            type: 'bar',
            title: `${activeGame.name} — 7 Günlük Wishlist Trendi`,
            subtitle: `Canlı toplam: ${steam.wishlist.total.toLocaleString()} wishlist`,
            items: steam.trendHistory.map((pt) => ({
              label: pt.label,
              value: pt.count,
              color: COLORS.accent,
            })),
          },
        });
      }

      // 5. Bölgesel İlgi Grafiği (Top 6 Ülke)
      if (steam.regions.length > 0) {
        list.push({
          id: 'steam_regions',
          category: 'steam',
          spec: {
            type: 'horizontal_bar',
            title: 'Bölgesel Wishlist Dağılımı (İlk 6 Ülke)',
            subtitle: 'Canlı Steamworks Partner ülke verisi',
            items: steam.regions.slice(0, 6).map((r) => ({
              label: r.country,
              value: r.sales,
              subtitle: `%${r.percent}`,
              color: COLORS.ocean,
            })),
          },
        });
      }
    }

    // 6. Geliştirici Görev & Bug Durum Dağılımı (Canlı CRUD Verisi)
    list.push({
      id: 'dev_tasks_dist',
      category: 'tasks',
      spec: {
        type: 'distribution',
        title: 'Geliştirici Görev & Bug Durum Dağılımı',
        subtitle: `Toplam ${taskStats.total} kayıtlı geliştirme görevi`,
        items: [
          { label: 'Açık', value: taskStats.open, color: COLORS.danger },
          { label: 'Devam Ediyor', value: taskStats.inProgress, color: '#f5a623' },
          { label: 'Çözüldü', value: taskStats.done, color: COLORS.accent },
        ],
      },
    });

    return list;
  }, [telemetry, steam, activeGame.name, taskStats]);

  const visibleCharts = useMemo(() => {
    if (activeCategory === 'all') return allCharts;
    return allCharts.filter((c) => c.category === activeCategory);
  }, [allCharts, activeCategory]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Üst Başlık */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Analiz & Veri Grafikleri</Text>
          <Text style={styles.topSubtitle}>{activeGame.name} • Canlı Görselleştirme Merkezi</Text>
        </View>
        <TouchableOpacity
          style={styles.copilotQuickBtn}
          onPress={() => router.push('/(tabs)/copilot')}
        >
          <Ionicons name="sparkles" size={14} color={COLORS.accent} />
          <Text style={styles.copilotQuickText}>Copilot</Text>
        </TouchableOpacity>
      </View>

      {/* Kategori Filtreleri */}
      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Tümü' },
            { key: 'telemetry', label: 'Telemetri' },
            { key: 'steam', label: 'Steam' },
            { key: 'tasks', label: 'Görevler' },
          ] as const
        ).map((cat) => {
          const active = activeCategory === cat.key;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setActiveCategory(cat.key)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={COLORS.accent} />
          <Text style={styles.loadingText}>Canlı grafik verileri hazırlanıyor...</Text>
        </View>
      ) : (
        <FlatList
          data={visibleCharts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <AnalyticsChartCard spec={item.spec} />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(28, insets.bottom + 16) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />
          }
          ListFooterComponent={
            <View style={styles.aiHintBox}>
              <Ionicons name="sparkles-outline" size={16} color={COLORS.accent} />
              <Text style={styles.aiHintText}>
                AI Copilot sekmesinde grafik veya oran sorduğunuzda, aynı görselleştirme motoru sohbet içinde de anlık grafik üretebilir.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  topSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  copilotQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  copilotQuickText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  filterChip: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  filterChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.accent,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  aiHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginTop: 4,
  },
  aiHintText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
});
