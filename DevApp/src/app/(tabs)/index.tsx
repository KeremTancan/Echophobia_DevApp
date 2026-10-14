// src/app/(tabs)/index.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import { fetchSteamMetrics, SteamMetrics, ECHOPHOBIA_STEAM_METRICS } from '../../services/steamService';
import {
  fetchLiveGameTelemetry,
  syncIncrementalTelemetry,
  GameTelemetryStats,
  FALLBACK_TELEMETRY_STATS,
} from '../../services/telemetryService';
import { useGame } from '../../context/GameContext';

export default function OverviewScreen() {
  const { activeGame } = useGame();
  const [steam, setSteam] = useState<SteamMetrics>(ECHOPHOBIA_STEAM_METRICS);
  const [telemetry, setTelemetry] = useState<GameTelemetryStats>(FALLBACK_TELEMETRY_STATS);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    const sData = await fetchSteamMetrics(activeGame.id);
    const tData = await fetchLiveGameTelemetry();
    setSteam(sData);
    setTelemetry(tData);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const sData = await fetchSteamMetrics(activeGame.id);
      const syncResult = await syncIncrementalTelemetry();
      setSteam(sData);
      setTelemetry(syncResult.stats);
    } catch (e) {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeGame.id]);

  const latestMatch = telemetry.recentMatches[0];

  return (
    <View style={styles.container}>
      <HeaderBar />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />
        }
      >
        {/* Hero Steam Card: Wishlist & Temel Metrikler */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroSub}>Toplam Steam Wishlist</Text>
            <View style={styles.softTrendBadge}>
              <Ionicons name="trending-up" size={12} color={COLORS.accent} />
              <Text style={styles.softTrendText}>+{steam.wishlist.dailyChange} bugün</Text>
            </View>
          </View>

          <Text style={styles.heroMainValue}>{steam.wishlist.total.toLocaleString()}</Text>

          {/* 3'lü Soft Alt Metrik Şeridi */}
          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>Anlık CCU</Text>
              <Text style={[styles.heroStatVal, { color: COLORS.accent }]}>{steam.ccu.current}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>Net Gelir</Text>
              <Text style={styles.heroStatVal}>${Math.round(steam.sales.netRevenueUSD / 1000)}k</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>İncelemeler</Text>
              <Text style={styles.heroStatVal}>%{steam.reviews.positivePercent}</Text>
            </View>
          </View>
        </View>

        {/* 2. Bölüm: Oyun Rol Dengesi (Hunter vs Runner) */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.cardTitle}>Oyun Denge Durumu</Text>
            <Text style={styles.cardMetaText}>{telemetry.totalMatches} Maç Kaydı</Text>
          </View>

          {/* Soft Denge Çubuğu */}
          <View style={styles.gaugeTrack}>
            <View style={[styles.gaugeHunter, { width: `${telemetry.hunterWinRate}%` }]} />
            <View style={[styles.gaugeRunner, { width: `${telemetry.runnerWinRate}%` }]} />
          </View>

          <View style={styles.gaugeLegendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>Hunter %{telemetry.hunterWinRate}</Text>
            </View>
            <Text style={styles.legendCenterMeta}>Ort. {telemetry.avgDurationMinutes} dk</Text>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.accent }]} />
              <Text style={styles.legendText}>Runner %{telemetry.runnerWinRate}</Text>
            </View>
          </View>
        </View>

        {/* 3. Bölüm: Son Karşılaşma & NLP Mikro Özeti */}
        {latestMatch && (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push('/telemetry')}
          >
            <View style={styles.sectionHeaderRow}>
              <View style={styles.matchStatusPill}>
                <View
                  style={[
                    styles.statusIndicatorDot,
                    { backgroundColor: latestMatch.result === 'HUNTER_VICTORY' ? COLORS.danger : COLORS.accent },
                  ]}
                />
                <Text style={styles.matchStatusLabel}>
                  {latestMatch.result === 'HUNTER_VICTORY' ? 'Hunter Zaferi' : 'Runners Kaçtı'}
                </Text>
              </View>
              <Text style={styles.cardMetaText}>{latestMatch.timestamp} • {latestMatch.durationFormatted}</Text>
            </View>

            <Text style={styles.nlpHeadline}>{latestMatch.nlpTitle}</Text>
            <Text style={styles.nlpParagraph}>{latestMatch.nlpSummary}</Text>

            <View style={styles.matchFooterSimple}>
              <Text style={styles.matchDetailText}>
                {latestMatch.mapName} • {latestMatch.batteriesPlaced}/5 Batarya • {latestMatch.downedCount} Düşürme
              </Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
            </View>
          </TouchableOpacity>
        )}

        {/* 4. Bölüm: AI Copilot Soft Tavsiye Kutusu */}
        <TouchableOpacity
          style={styles.copilotSoftCard}
          activeOpacity={0.8}
          onPress={() => router.push('/copilot')}
        >
          <View style={styles.copilotTopRow}>
            <Ionicons name="sparkles" size={14} color={COLORS.accent} />
            <Text style={styles.copilotTag}>Copilot İçgörüsü</Text>
          </View>
          <Text style={styles.copilotBody}>
            Construction haritasında Hunter %54 önde. Decoy ses eşyalarının menzilini biraz artırmak asimetrik dengeyi %50'ye yaklaştırabilir.
          </Text>
          <View style={styles.copilotArrowRow}>
            <Text style={styles.copilotActionText}>Sohbete Git</Text>
            <Ionicons name="arrow-forward" size={12} color={COLORS.accent} style={{ marginLeft: 4 }} />
          </View>
        </TouchableOpacity>
      </ScrollView>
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
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  softTrendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  softTrendText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  heroMainValue: {
    color: COLORS.textPrimary,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 18,
  },
  heroStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginBottom: 2,
  },
  heroStatVal: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  heroDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.borderSubtle,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  cardMetaText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  gaugeTrack: {
    height: 8,
    backgroundColor: COLORS.bgDark,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
  },
  gaugeHunter: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  gaugeRunner: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  gaugeLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  legendCenterMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  matchStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicatorDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  matchStatusLabel: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  nlpHeadline: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  nlpParagraph: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  matchFooterSimple: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  matchDetailText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  copilotSoftCard: {
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  copilotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  copilotTag: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  copilotBody: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  copilotArrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  copilotActionText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
  },
});
