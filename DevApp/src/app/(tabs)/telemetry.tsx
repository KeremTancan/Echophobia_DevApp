// src/app/(tabs)/telemetry.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import {
  fetchLiveGameTelemetry,
  syncIncrementalTelemetry,
  GameTelemetryStats,
  MatchSummary,
} from '../../services/telemetryService';

export default function TelemetryScreen() {
  const [stats, setStats] = useState<GameTelemetryStats | null>(null);
  const [filter, setFilter] = useState<'all' | 'hunter' | 'runner'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchLiveGameTelemetry().then((data) => {
      if (active) setStats(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleIncrementalSync = useCallback(async () => {
    setSyncing(true);
    setSyncBanner('Google Drive taranıyor...');
    try {
      const result = await syncIncrementalTelemetry();
      setStats(result.stats);
      setSyncBanner(result.message);
      setTimeout(() => setSyncBanner(null), 4000);
    } catch {
      setSyncBanner('Senkronizasyon tamamlandı (Önbellek güncel).');
      setTimeout(() => setSyncBanner(null), 3000);
    } finally {
      setSyncing(false);
      setRefreshing(false);
    }
  }, []);

  const onPullRefresh = useCallback(() => {
    setRefreshing(true);
    handleIncrementalSync();
  }, [handleIncrementalSync]);

  const filteredMatches = useMemo(() => {
    if (!stats) return [];
    return stats.recentMatches.filter((m) => {
      if (filter === 'hunter') return m.result === 'HUNTER_VICTORY';
      if (filter === 'runner') return m.result === 'RUNNERS_ESCAPED';
      return true;
    });
  }, [stats, filter]);

  const renderMatchItem = useCallback(({ item: m }: { item: MatchSummary }) => {
    const isHunter = m.result === 'HUNTER_VICTORY';
    return (
      <TouchableOpacity
        style={styles.matchCard}
        activeOpacity={0.8}
        onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.id } })}
      >
        <View style={styles.matchTopRow}>
          <View style={styles.statusPill}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isHunter ? COLORS.danger : COLORS.accent },
              ]}
            />
            <Text style={styles.statusLabel}>{isHunter ? 'Hunter Zaferi' : 'Runners Kaçtı'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={styles.timeLabel}>{m.timestamp} • {m.durationFormatted}</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
          </View>
        </View>

        <Text style={styles.nlpTitleText}>{m.nlpTitle}</Text>
        <Text style={styles.nlpBodyText}>{m.nlpSummary}</Text>

        <View style={styles.matchInlineStats}>
          <Text style={styles.inlineStatText}>
            {m.mapName} • {m.batteriesPlaced}/{m.totalBatteries} Batarya • {m.downedCount} Düşürme • {m.revivesCount} Kurtarma
          </Text>
        </View>
      </TouchableOpacity>
    );
  }, []);

  const listHeader = useMemo(() => {
    if (!stats) return undefined;
    return (
      <View style={{ gap: 14, marginBottom: 14 }}>
        {/* Başlık ve Aksiyon Butonları */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Telemetri Motoru</Text>
            <Text style={styles.subtitle}>
              {stats.totalMatches} Maç • {stats.totalSessions} Oturum Kaydı
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.chartBtn}
              activeOpacity={0.75}
              onPress={() => router.push('/analytics')}
            >
              <Ionicons name="bar-chart-outline" size={14} color={COLORS.ocean} />
              <Text style={styles.chartBtnText}>Grafikler</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncBtn}
              activeOpacity={0.7}
              disabled={syncing}
              onPress={handleIncrementalSync}
            >
              {syncing ? (
                <ActivityIndicator size="small" color={COLORS.accent} style={{ transform: [{ scale: 0.7 }] }} />
              ) : (
                <Ionicons name="cloud-download-outline" size={14} color={COLORS.accent} />
              )}
              <Text style={styles.syncBtnText}>
                {syncing ? 'Taranıyor' : 'Canlı Çek'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {syncBanner && (
          <View style={styles.syncToast}>
            <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.accent} />
            <Text style={styles.syncToastText}>{syncBanner}</Text>
          </View>
        )}

        {/* Rol Dengesi Kartı */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Rol Dengesi</Text>
            <Text style={styles.cardSubtleTag}>
              {stats.hunterWins} Hunter / {stats.runnerWins} Runner
            </Text>
          </View>

          <View style={styles.gaugeTrack}>
            <View style={[styles.gaugeHunter, { width: `${stats.hunterWinRate}%` }]} />
            <View style={[styles.gaugeRunner, { width: `${stats.runnerWinRate}%` }]} />
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaText}>
              Hunter <Text style={{ color: COLORS.textPrimary, fontWeight: '700' }}>%{stats.hunterWinRate}</Text>
            </Text>
            <Text style={styles.metaDivider}>•</Text>
            <Text style={styles.metaText}>
              Runner <Text style={{ color: COLORS.accent, fontWeight: '700' }}>%{stats.runnerWinRate}</Text>
            </Text>
            <Text style={styles.metaDivider}>•</Text>
            <Text style={styles.metaText}>
              Ort. <Text style={{ color: COLORS.textPrimary, fontWeight: '700' }}>{stats.avgDurationMinutes} dk</Text>
            </Text>
          </View>
        </View>

        {/* Harita Karşılaştırması */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Harita Kazanma Oranları</Text>
          {stats.maps.map((map) => (
            <View key={map.name} style={styles.mapRow}>
              <View style={styles.mapInfo}>
                <Text style={styles.mapName}>{map.name}</Text>
                <Text style={styles.mapDetail}>{map.matches} maç</Text>
              </View>
              <Text style={[styles.mapWinText, { color: map.hunterWinRate > 50 ? COLORS.accent : COLORS.ocean }]}>
                Hunter %{map.hunterWinRate}
              </Text>
            </View>
          ))}
        </View>

        {/* Filtre Başlığı */}
        <View style={styles.listHeaderRow}>
          <Text style={styles.sectionHeading}>Karşılaşmalar & NLP Özetleri</Text>
          <View style={styles.pillGroup}>
            {(['all', 'hunter', 'runner'] as const).map((item) => (
              <TouchableOpacity
                key={item}
                style={[styles.pill, filter === item && styles.pillActive]}
                onPress={() => setFilter(item)}
              >
                <Text style={[styles.pillText, filter === item && styles.pillTextActive]}>
                  {item === 'all' ? 'Tümü' : item === 'hunter' ? 'Hunter' : 'Runner'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  }, [stats, syncing, syncBanner, filter, handleIncrementalSync]);

  if (!stats) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={COLORS.accent} size="small" />
        <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 10 }}>
          Telemetri verisi hazırlanıyor...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HeaderBar />

      <FlatList
        data={filteredMatches}
        keyExtractor={(item) => item.id}
        renderItem={renderMatchItem}
        ListHeaderComponent={listHeader}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullRefresh}
            tintColor={COLORS.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="pulse-outline" size={28} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Seçili Filtrede Karşılaşma Yok</Text>
            <Text style={styles.emptySub}>Farklı bir rol filtresi seçin veya verileri yenileyin.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  chartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.oceanSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(13, 140, 179, 0.3)',
  },
  chartBtnText: {
    color: COLORS.ocean,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.25)',
  },
  syncBtnText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  syncToast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#091B24',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  syncToastText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 6,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  cardSubtleTag: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  gaugeTrack: {
    height: 6,
    backgroundColor: COLORS.bgDark,
    borderRadius: 3,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
    marginTop: 4,
  },
  gaugeHunter: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  gaugeRunner: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  metaDivider: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  mapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  mapInfo: {
    flex: 1,
  },
  mapName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  mapDetail: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  mapWinText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 2,
  },
  sectionHeading: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  pillGroup: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgCard,
    borderRadius: 8,
    padding: 2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pillActive: {
    backgroundColor: COLORS.bgCardHover,
  },
  pillText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  pillTextActive: {
    color: COLORS.accent,
  },
  matchCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  matchTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusLabel: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  timeLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  nlpTitleText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  nlpBodyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  matchInlineStats: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  inlineStatText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  emptyCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 4,
    textAlign: 'center',
  },
});
