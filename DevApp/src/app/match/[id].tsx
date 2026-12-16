// src/app/match/[id].tsx
import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/theme';
import {
  fetchLiveGameTelemetry,
  summarizeSingleMatchWithCopilot,
  MatchSummary,
} from '../../services/telemetryService';
import { getCopilotServerUrl } from '../../services/copilotService';
import { useGame } from '../../context/GameContext';
import { useDevTasks } from '../../hooks/useDevTasks';
import AnalyticsChartCard from '../../components/AnalyticsCharts';

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { activeGame } = useGame();
  const { addTask } = useDevTasks();

  const [match, setMatch] = useState<MatchSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [regeneratingNlp, setRegeneratingNlp] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchLiveGameTelemetry()
      .then((stats) => {
        if (!mounted) return;
        const found = stats.recentMatches.find((m) => m.id === id) || null;
        setMatch(found);

        // Eğer özet henüz yerel yedekse arka planda Copilot BiGRU Seq2Seq'ten canlı üret
        if (found && (!found.nlpEngine || found.nlpEngine.includes('Çevrimdışı'))) {
          getCopilotServerUrl()
            .then((url) => summarizeSingleMatchWithCopilot(found, url, false))
            .then((liveMatch) => {
              if (mounted) setMatch(liveMatch);
            })
            .catch(() => {});
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleRegenerateNlp = async () => {
    if (!match || regeneratingNlp) return;
    setRegeneratingNlp(true);
    try {
      const url = await getCopilotServerUrl();
      const updated = await summarizeSingleMatchWithCopilot(match, url, true);
      setMatch(updated);
    } finally {
      setRegeneratingNlp(false);
    }
  };

  const matchChartSpec = useMemo(() => {
    if (!match) return null;
    return {
      type: 'bar' as const,
      title: 'Karşılaşma Metrik Karşılaştırması',
      subtitle: `${match.mapName} • Süre: ${match.durationFormatted}`,
      items: [
        { label: 'Batarya', value: match.batteriesPlaced, color: COLORS.accent },
        { label: 'Kaçan', value: match.escapedCount, color: COLORS.ocean },
        { label: 'Düşürme', value: match.downedCount, color: COLORS.danger },
        { label: 'Kurtarma', value: match.revivesCount, color: COLORS.warning },
      ],
    };
  }, [match]);

  const handleCreateBalanceTask = () => {
    if (!match) return;
    addTask({
      gameId: activeGame?.id || 'general',
      title: `${match.mapName} — Maç #${match.id.slice(-4)} denge incelemesi`,
      description: `${match.nlpTitle}. Süre: ${match.durationFormatted}, Batarya: ${match.batteriesPlaced}/${match.totalBatteries}, Düşürme: ${match.downedCount}.`,
      priority: 'medium',
      category: 'balance',
      status: 'open',
    });
    Alert.alert(
      'Görev Oluşturuldu',
      'Bu maç için Görev & Bug Takibi listesine yeni bir denge görevi eklendi.',
      [
        { text: 'Tamam', style: 'cancel' },
        { text: 'Görevlere Git', onPress: () => router.push('/tasks') },
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerBox, { paddingTop: insets.top }]}>
        <ActivityIndicator color={COLORS.accent} />
        <Text style={styles.mutedText}>Maç detayı yükleniyor...</Text>
      </View>
    );
  }

  if (!match) {
    return (
      <View style={[styles.container, styles.centerBox, { paddingTop: insets.top }]}>
        <Ionicons name="alert-circle-outline" size={32} color={COLORS.textMuted} />
        <Text style={styles.notFoundTitle}>Karşılaşma Bulunamadı</Text>
        <Text style={styles.mutedText}>ID: {id}</Text>
        <TouchableOpacity style={styles.backFallbackBtn} onPress={() => router.back()}>
          <Text style={styles.backFallbackText}>Telemetriye Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isHunter = match.result === 'HUNTER_VICTORY';
  const batteryPct = Math.min(100, Math.round((match.batteriesPlaced / Math.max(1, match.totalBatteries)) * 100));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Üst Gezinme Barı */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Karşılaşma Detayı</Text>
          <Text style={styles.topSubtitle}>
            {match.mapName} • {match.timestamp}
          </Text>
        </View>
        <View
          style={[
            styles.resultBadge,
            { backgroundColor: isHunter ? 'rgba(235, 87, 87, 0.14)' : COLORS.accentSoft },
          ]}
        >
          <Text style={[styles.resultBadgeText, { color: isHunter ? COLORS.danger : COLORS.accent }]}>
            {isHunter ? 'HUNTER' : 'RUNNERS'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(30, insets.bottom + 16) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* NLP Özet Kartı */}
        <View style={styles.card}>
          <View style={styles.nlpHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.nlpLabel}>NLP MAÇ ÖZETİ</Text>
              {match.nlpEngine && (
                <Text style={styles.nlpEngineBadge}>{match.nlpEngine}</Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.nlpRefreshBtn}
              activeOpacity={0.75}
              disabled={regeneratingNlp}
              onPress={handleRegenerateNlp}
            >
              {regeneratingNlp ? (
                <ActivityIndicator size="small" color={COLORS.accent} style={{ transform: [{ scale: 0.7 }] }} />
              ) : (
                <Ionicons name="sparkles-outline" size={14} color={COLORS.accent} />
              )}
              <Text style={styles.nlpRefreshText}>Yeni Üret</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.nlpTitle}>{match.nlpTitle}</Text>
          <Text style={styles.nlpBody}>{match.nlpSummary}</Text>
        </View>

        {/* 4 Temel KPI Kutusu */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiBox}>
            <Ionicons name="time-outline" size={16} color={COLORS.ocean} />
            <Text style={styles.kpiVal}>{match.durationFormatted}</Text>
            <Text style={styles.kpiLbl}>Süre</Text>
          </View>
          <View style={styles.kpiBox}>
            <Ionicons name="battery-charging-outline" size={16} color={COLORS.accent} />
            <Text style={styles.kpiVal}>
              {match.batteriesPlaced}/{match.totalBatteries}
            </Text>
            <Text style={styles.kpiLbl}>Batarya (%{batteryPct})</Text>
          </View>
          <View style={styles.kpiBox}>
            <Ionicons name="skull-outline" size={16} color={COLORS.danger} />
            <Text style={styles.kpiVal}>{match.downedCount}</Text>
            <Text style={styles.kpiLbl}>Düşürme</Text>
          </View>
          <View style={styles.kpiBox}>
            <Ionicons name="medkit-outline" size={16} color={COLORS.warning} />
            <Text style={styles.kpiVal}>{match.revivesCount}</Text>
            <Text style={styles.kpiLbl}>Kurtarma</Text>
          </View>
        </View>

        {/* Görsel Grafik */}
        {matchChartSpec && <AnalyticsChartCard spec={matchChartSpec} />}

        {/* Oturum ve Roller */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Oturum Bilgileri</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Maç Kimliği</Text>
            <Text style={styles.infoVal}>{match.id}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Harita</Text>
            <Text style={styles.infoVal}>{match.mapName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Kaçan Runner Sayısı</Text>
            <Text style={styles.infoVal}>
              {match.escapedCount} / {match.totalRunners}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Kayıtlı Roller</Text>
            <Text style={styles.infoVal}>
              {match.playerRoles.length > 0 ? match.playerRoles.join(', ') : 'Belirtilmedi'}
            </Text>
          </View>
        </View>

        {/* CRUD Entegrasyon Aksiyonu */}
        <TouchableOpacity style={styles.taskCtaBtn} onPress={handleCreateBalanceTask}>
          <Ionicons name="add-circle-outline" size={18} color={COLORS.bgDark} />
          <Text style={styles.taskCtaText}>Bu Maç İçin Denge Görevi Oluştur</Text>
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
  centerBox: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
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
  resultBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  resultBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  nlpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  nlpLabel: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  nlpEngineBadge: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  nlpRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  nlpRefreshText: {
    color: COLORS.accent,
    fontSize: 10.5,
    fontWeight: '700',
  },
  nlpTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  nlpBody: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  kpiBox: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'flex-start',
    gap: 4,
  },
  kpiVal: {
    color: COLORS.textPrimary,
    fontSize: 19,
    fontWeight: '800',
  },
  kpiLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  infoKey: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  infoVal: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '60%',
    textAlign: 'right',
  },
  taskCtaBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  taskCtaText: {
    color: COLORS.bgDark,
    fontSize: 13,
    fontWeight: '800',
  },
  notFoundTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  mutedText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  backFallbackBtn: {
    marginTop: 8,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  backFallbackText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 12,
  },
});
