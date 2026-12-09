// src/app/(tabs)/steam.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import { useGame } from '../../context/GameContext';
import { fetchSteamMetrics, SteamMetrics } from '../../services/steamService';

const RAINBOW_COLORS = [
  '#4CAF50', '#8BC34A', '#CDDC39', '#FFEB3B', '#FFC107',
  '#FF9800', '#FF5722', '#F44336', '#E91E63', '#9C27B0',
  '#673AB7', '#3F51B5', '#2196F3', '#03A9F4', '#00BCD4',
  '#009688', '#4CAF50', '#8BC34A', '#CDDC39', '#FFEB3B',
];

export default function SteamScreen() {
  const {
    activeGame,
    allGames,
    selectGame,
    refreshGameCCU,
    steamworksApiKey,
    isApiKeyConfigured,
    updateGame,
  } = useGame();

  const [metrics, setMetrics] = useState<SteamMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchSteamMetrics(activeGame, steamworksApiKey)
      .then((data) => {
        if (!active) return;
        setMetrics(data);
        if (data.wishlist.total > 0 && activeGame.totalWishlists !== data.wishlist.total) {
          updateGame(activeGame.id, { totalWishlists: data.wishlist.total });
        }
      })
      .catch((err) => {
        console.log('Steam load error:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGame.id, activeGame.steamAppId, steamworksApiKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    setSyncStatus('Steam API sorgulanıyor...');
    try {
      await refreshGameCCU(activeGame.id);
      const data = await fetchSteamMetrics(activeGame, steamworksApiKey);
      setMetrics(data);
      if (data.wishlist.total > 0 && activeGame.totalWishlists !== data.wishlist.total) {
        updateGame(activeGame.id, { totalWishlists: data.wishlist.total });
      }
      setSyncStatus('Steam verileri güncellendi!');
      setTimeout(() => setSyncStatus(null), 3000);
    } catch {
      setSyncStatus('Steam bağlantısı başarısız.');
      setTimeout(() => setSyncStatus(null), 3000);
    } finally {
      setRefreshing(false);
    }
  };

  const openSteamStore = () => {
    if (activeGame.status === 'playtest') {
      Linking.openURL('https://partner.steamgames.com/');
    } else if (activeGame.steamAppId) {
      Linking.openURL(`https://store.steampowered.com/app/${activeGame.steamAppId}/`);
    }
  };

  if (loading || !metrics) {
    return (
      <View style={styles.container}>
        <HeaderBar />
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={COLORS.accent} />
          <Text style={styles.loadingText}>Steam verileri yükleniyor...</Text>
        </View>
      </View>
    );
  }

  const isDemo = activeGame.status === 'demo';
  const isPlaytest = activeGame.status === 'playtest';
  const isUnreleased = activeGame.status === 'unreleased';
  const isReleased = activeGame.status === 'released';
  const pStats = activeGame.steamworksStats || {
    lifetimeRevenueGross: 0,
    lifetimeRevenueNet: 0,
    lifetimeSteamUnits: 0,
    lifetimeFreeLicenses: 0,
    lifetimeTotalUnits: 0,
    lifetimeUnitsReturned: 0,
    currentPlayers: metrics.ccu.current,
    dailyActiveUsers: 0,
    lifetimeUniqueUsers: 0,
    medianTimePlayedMinutes: 0,
    wishlists: metrics.wishlist.total,
    todayComplimentaryUnits: 0,
    todayTotalUnits: 0,
    todayTotalRevenue: 0,
    lastUpdated: '',
  };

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
        {/* Bildirim Çubuğu */}
        {syncStatus && (
          <View style={styles.syncBanner}>
            <Ionicons name="cloud-done-outline" size={14} color={COLORS.accent} />
            <Text style={styles.syncBannerText}>{syncStatus}</Text>
          </View>
        )}

        {/* 1. STEAM HERO HEADER & KAPAK GÖRSELİ */}
        <View style={styles.heroCard}>
          {metrics.headerImage ? (
            <Image source={{ uri: metrics.headerImage }} style={styles.heroBanner} />
          ) : (
            <View style={[styles.heroBanner, styles.placeholderBanner]}>
              <Ionicons name="game-controller" size={32} color={COLORS.borderSoft} />
            </View>
          )}

          <View style={styles.heroOverlayContent}>
            <View style={styles.heroTopRow}>
              <View style={styles.statusPillBadge}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isDemo ? COLORS.accent : isPlaytest ? '#f5a623' : isUnreleased ? COLORS.ocean : COLORS.accent },
                  ]}
                />
                <Text style={styles.statusPillText}>
                  {isDemo ? 'CANLI DEMO' : isPlaytest ? 'PLAYTEST (KAPALI TEST)' : isUnreleased ? 'ÇIKIŞ ÖNCESİ' : 'TAM SÜRÜM'}
                </Text>
              </View>

              <TouchableOpacity style={styles.storeLinkBtn} onPress={openSteamStore}>
                <Text style={styles.storeLinkText}>
                  {isPlaytest ? 'Steamworks' : 'Steam Mağazası'}
                </Text>
                <Ionicons name="open-outline" size={12} color={COLORS.textPrimary} style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>

            <Text style={styles.heroTitle}>{metrics.gameName}</Text>
            <Text style={styles.heroSubText}>
              App ID: {metrics.appId} • Çıkış: {metrics.releaseDateText}
            </Text>
          </View>
        </View>

        {/* STEAMWORKS PARTNER API BAĞLANTI DURUMU & ÇAĞRI KARTI */}
        {!isApiKeyConfigured ? (
          <View style={styles.apiPromptCard}>
            <View style={styles.apiPromptIcon}>
              <Ionicons name="key" size={16} color={COLORS.accent} />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.apiPromptTitle}>Steamworks Partner API</Text>
              <Text style={styles.apiPromptText}>
                Gerçek Wishlist ve Satış verilerinizi Valve&apos;dan canlı çekmek için Web API anahtarınızı bağlayın.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.apiPromptBtn}
              onPress={() => router.push('/more')}
            >
              <Text style={styles.apiPromptBtnText}>Anahtar Gir</Text>
              <Ionicons name="arrow-forward" size={11} color="#06090E" style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.apiLiveBadge}>
            <View style={[styles.pulseDot, { backgroundColor: COLORS.accent }]} />
            <Text style={styles.apiLiveText}>
              {metrics.partnerApiMessage || 'Steamworks Partner API Canlı Bağlı • Resmi Veri Akışı'}
            </Text>
          </View>
        )}

        {/* RESMİ STEAMWORKS PARTNER DASHBOARD (STEAMWORKS BACKEND GÖRÜNÜMÜ) */}
        <View style={styles.steamworksCard}>
          <View style={styles.steamworksHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.steamworksTitle}>
                Game: {metrics.gameName} ({metrics.appId})
              </Text>
            </View>
          </View>

          {/* Steamworks Signature Rainbow Dashed Progress Bar */}
          <View style={styles.rainbowBar}>
            {RAINBOW_COLORS.map((c, i) => (
              <View key={i} style={[styles.rainbowSegment, { backgroundColor: c }]} />
            ))}
          </View>

          {/* Steamworks Dashboard Metrik Tablosu (Kullanıcının Steamworks Paneliyle 1-e-1) */}
          <View style={styles.steamworksTable}>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Lifetime Steam revenue (gross)</Text>
              <Text style={styles.tableVal}>
                ${pStats.lifetimeRevenueGross || 0} (gross revenue, includes VAT, DLC and any bundles)
              </Text>
            </View>
            <View style={[styles.tableRow, styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Lifetime Steam revenue (net)</Text>
              <Text style={styles.tableVal}>
                ${pStats.lifetimeRevenueNet || 0} (gross revenues less returns, chargebacks, and taxes)
              </Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Lifetime Steam units (?)</Text>
              <Text style={styles.tableVal}>{(pStats.lifetimeSteamUnits || 0).toLocaleString()}</Text>
            </View>
            {(isDemo || isPlaytest) && (
              <View style={[styles.tableRow, styles.tableRowAlt]}>
                <Text style={styles.tableLabel}>Lifetime free licenses (?)</Text>
                <Text style={[styles.tableVal, { fontWeight: '700', color: '#67c1f5' }]}>
                  {(pStats.lifetimeFreeLicenses || 0).toLocaleString()}
                </Text>
              </View>
            )}
            <View style={[styles.tableRow, (!isDemo && !isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Lifetime total units (?)</Text>
              <Text style={[styles.tableVal, { fontWeight: '700', color: '#ffffff' }]}>
                {(pStats.lifetimeTotalUnits || 0).toLocaleString()}
              </Text>
            </View>
            <View style={[styles.tableRow, (isDemo || isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Lifetime units returned</Text>
              <Text style={styles.tableVal}>{pStats.lifetimeUnitsReturned || 0} (0.0% of Steam units)</Text>
            </View>
            <View style={[styles.tableRow, (!isDemo && !isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Current players (?)</Text>
              <Text style={styles.tableVal}>
                {metrics.ccu.current} <Text style={styles.tableLink}>(view detailed player breakdown)</Text>
              </Text>
            </View>
            <View style={[styles.tableRow, (isDemo || isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Daily active users</Text>
              <Text style={styles.tableVal}>
                {pStats.dailyActiveUsers || 0} (average, past 7 days)
              </Text>
            </View>
            <View style={[styles.tableRow, (!isDemo && !isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Lifetime unique users (?)</Text>
              <Text style={[styles.tableVal, { fontWeight: '700', color: '#a4d007' }]}>
                {(pStats.lifetimeUniqueUsers || 0).toLocaleString()}
              </Text>
            </View>
            <View style={[styles.tableRow, (isDemo || isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Median time played</Text>
              <Text style={styles.tableVal}>
                {pStats.medianTimePlayedMinutes || 0} minutes
              </Text>
            </View>
            <View style={[styles.tableRow, (!isDemo && !isPlaytest) && styles.tableRowAlt]}>
              <Text style={styles.tableLabel}>Wishlists</Text>
              <Text style={styles.tableVal}>
                <Text style={{ fontWeight: '800', color: COLORS.accent }}>{metrics.wishlist.total.toLocaleString()}</Text>{' '}
                <Text style={styles.tableLink}>(view detailed wishlist breakdown)</Text>
              </Text>
            </View>
            {activeGame.id === 'echophobia_main' && (
              <View style={[styles.tableRow, styles.tableRowAlt]}>
                <Text style={styles.tableLabel}>Demo version</Text>
                <TouchableOpacity onPress={() => {
                  const demo = allGames.find(g => g.status === 'demo');
                  if (demo) selectGame(demo.id);
                }}>
                  <Text style={[styles.tableLink, { textDecorationLine: 'underline', color: '#67c1f5' }]}>
                    Echophobia Demo
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Günlük Özet Filtre Çubuğu */}
          <View style={styles.recentBarRow}>
            <Text style={styles.recentBarLabel}>
              View most recent: <Text style={styles.recentActive}>today</Text> | yesterday | 1 week | 2 weeks | 1 month | all history
            </Text>
          </View>

          <View style={styles.todayBox}>
            <Text style={styles.todayHeader}>Today ({pStats.lastUpdated || 'Steamworks'})</Text>
            <View style={styles.todayRow}>
              <Text style={styles.todayLabel}>{isDemo || isPlaytest ? 'Complimentary Units' : 'New Units'}</Text>
              <Text style={styles.todayVal}>
                {pStats.todayComplimentaryUnits || 0}
              </Text>
            </View>
            <View style={styles.todayRow}>
              <Text style={styles.todaySubLabel}>- {metrics.gameName} (no cost)</Text>
              <Text style={styles.todayVal}>
                {pStats.todayComplimentaryUnits || 0}
              </Text>
            </View>
            <View style={[styles.todayRow, styles.todayBorderTop]}>
              <Text style={styles.todayLabelBold}>Total units</Text>
              <Text style={styles.todayValBold}>
                {pStats.todayTotalUnits || 0}
              </Text>
            </View>
            <View style={styles.todayRow}>
              <Text style={styles.todayLabelBold}>Total revenue</Text>
              <Text style={styles.todayValBold}>${pStats.todayTotalRevenue || 0}</Text>
            </View>
          </View>
        </View>

        {/* 2. CANLI STEAM OYUNCU SAYISI (CCU) KARTI */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={styles.pulseDot} />
              <Text style={styles.cardTitle}>Canlı Eşzamanlı Oyuncu (CCU)</Text>
            </View>
            <TouchableOpacity onPress={onRefresh} style={styles.refreshIconBtn}>
              <Ionicons name="refresh" size={14} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.mainNumberRow}>
            <Text style={styles.bigNumber}>{metrics.ccu.current}</Text>
            <Text style={styles.ccuOnlineLabel}>Şu an oyunda</Text>
          </View>

          <View style={styles.ccuStatsRow}>
            <View style={styles.ccuStatBox}>
              <Text style={styles.ccuStatLabel}>24 Saatlik Zirve</Text>
              <Text style={styles.ccuStatVal}>{metrics.ccu.peak24h}</Text>
            </View>
            <View style={styles.dividerVertical} />
            <View style={styles.ccuStatBox}>
              <Text style={styles.ccuStatLabel}>Tüm Zamanlar Zirvesi</Text>
              <Text style={styles.ccuStatVal}>{metrics.ccu.allTimePeak}</Text>
            </View>
            <View style={styles.dividerVertical} />
            <View style={styles.ccuStatBox}>
              <Text style={styles.ccuStatLabel}>Durum</Text>
              <Text style={[styles.ccuStatVal, { color: metrics.ccu.current > 0 ? COLORS.accent : COLORS.textMuted }]}>
                {metrics.ccu.current > 0 ? 'Aktif' : 'Beklemede'}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. SENARYO A: EĞER DEMO İSE -> DEMO DÖNÜŞÜM & PERFORMANS */}
        {isDemo && metrics.demoStats && (
          <>
            {/* Demo ➔ Ana Oyun Dönüşüm Köprüsü */}
            <View style={[styles.card, { borderColor: 'rgba(19, 222, 200, 0.3)' }]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Demo ➔ Wishlist Dönüşüm Oranı</Text>
                <View style={styles.accentBadge}>
                  <Text style={styles.accentBadgeText}>%{metrics.demoStats.demoToWishlistRate}</Text>
                </View>
              </View>

              <Text style={styles.bridgeDescription}>
                Demoyu deneyen oyuncuların ana oyunu istek listesine ekleme başarısı:
              </Text>

              <View style={styles.conversionBarTrack}>
                <View
                  style={[styles.conversionBarFill, { width: `${metrics.demoStats.demoToWishlistRate}%` }]}
                />
              </View>

              <View style={styles.metricThreeCol}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabelSmall}>Toplam Demo Lisansı</Text>
                  <Text style={styles.metricValMedium}>{metrics.demoStats.totalDownloads.toLocaleString()}</Text>
                </View>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabelSmall}>Medyan Süre</Text>
                  <Text style={styles.metricValMedium}>{metrics.demoStats.avgDemoPlayMinutes} dk</Text>
                </View>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabelSmall}>Benzersiz Oyuncu</Text>
                  <Text style={[styles.metricValMedium, { color: COLORS.accent }]}>
                    {metrics.demoStats.uniqueUsers.toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Demo Haftalık Oyuncu Trendi */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Haftalık Demo Oyuncu Akışı</Text>
              <View style={styles.barChartRow}>
                {metrics.trendHistory.map((item, idx) => {
                  const heightPercent = Math.min(100, Math.max(15, (item.count / 60) * 100));
                  return (
                    <View key={idx} style={styles.barCol}>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${heightPercent}%` }]} />
                      </View>
                      <Text style={styles.barLabel}>{item.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {/* 4. SENARYO B: EĞER ÇIKIŞ ÖNCESİ (YAKINDA) İSE -> WISHLIST & ÇIKIŞ BEKLENTİSİ */}
        {isUnreleased && (
          <>
            {/* Wishlist Büyüme Kartı */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.cardTitle}>Toplam Wishlist (İstek Listesi)</Text>
                  {metrics.wishlist.isEstimated ? (
                    <View style={styles.microBadge}>
                      <Text style={styles.microBadgeText}>Tahmini</Text>
                    </View>
                  ) : (
                    <View style={[styles.microBadge, { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent }]}>
                      <Text style={[styles.microBadgeText, { color: COLORS.accent }]}>Canlı Partner</Text>
                    </View>
                  )}
                </View>
                <View style={styles.accentBadge}>
                  <Text style={styles.accentBadgeText}>+{metrics.wishlist.dailyChange} bugün</Text>
                </View>
              </View>

              <View style={styles.mainNumberRow}>
                <Text style={styles.bigNumber}>{metrics.wishlist.total.toLocaleString()}</Text>
                <Text style={styles.subGrowthText}>Haftalık +{metrics.wishlist.weeklyChange}</Text>
              </View>

              {/* Çıkış Hedefi (Örn: 20,000 Wishlist) */}
              <View style={styles.goalRow}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={styles.goalLabel}>Lansman Hedefi: 20.000</Text>
                  <Text style={styles.goalPercent}>
                    %{Math.round((metrics.wishlist.total / 20000) * 100)} Tamamlandı
                  </Text>
                </View>
                <View style={styles.conversionBarTrack}>
                  <View
                    style={[
                      styles.conversionBarFill,
                      { width: `${Math.min(100, (metrics.wishlist.total / 20000) * 100)}%` },
                    ]}
                  />
                </View>
              </View>

              {/* Haftalık Trend Barı */}
              <View style={styles.barChartRow}>
                {metrics.trendHistory.map((item, idx) => {
                  const base = Math.max(0, metrics.wishlist.total - 1000);
                  const ratio = Math.max(0.2, (item.count - base) / 1000);
                  return (
                    <View key={idx} style={styles.barCol}>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${Math.min(100, ratio * 100)}%` }]} />
                      </View>
                      <Text style={styles.barLabel}>{item.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {/* 5. SENARYO C: EĞER PLAYTEST İSE -> KAPALI TEST VE AKTİVASYON DETAYLARI */}
        {isPlaytest && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="shield-checkmark" size={18} color="#f5a623" style={{ marginRight: 6 }} />
                <Text style={styles.cardTitle}>Playtest Kapalı Beta Durumu</Text>
              </View>
              <View style={[styles.microBadge, { backgroundColor: 'rgba(245, 166, 35, 0.15)', borderColor: '#f5a623' }]}>
                <Text style={[styles.microBadgeText, { color: '#f5a623' }]}>Steam Key / Beta</Text>
              </View>
            </View>

            <View style={styles.twoColGrid}>
              <View style={styles.subMetricBox}>
                <Text style={styles.metricLabel}>Aktif Test Lisansı (Paket 1493940)</Text>
                <Text style={[styles.metricValue, { color: COLORS.accent }]}>
                  {pStats.lifetimeTotalUnits || 0}
                </Text>
                <Text style={styles.metricSub}>Gross activations</Text>
              </View>

              <View style={styles.subMetricBox}>
                <Text style={styles.metricLabel}>Benzersiz Testçi</Text>
                <Text style={styles.metricValue}>{pStats.lifetimeUniqueUsers || 0}</Text>
                <Text style={styles.metricSub}>Tüm zamanlar tekil kullanıcı</Text>
              </View>
            </View>
          </View>
        )}

        {/* 6. SENARYO D: EĞER YAYINLANDI İSE -> GERÇEK GELİR VE SATIŞLAR */}
        {isReleased && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Satış & Hakediş Dökümü</Text>

            <View style={styles.twoColGrid}>
              <View style={styles.subMetricBox}>
                <Text style={styles.metricLabel}>Net Gelir (Tahmini)</Text>
                <Text style={[styles.metricValue, { color: COLORS.accent }]}>
                  ${metrics.sales.netRevenueUSD.toLocaleString()}
                </Text>
                <Text style={styles.metricSub}>Tüm kesintiler sonrası</Text>
              </View>

              <View style={styles.subMetricBox}>
                <Text style={styles.metricLabel}>Satılan Kopya</Text>
                <Text style={styles.metricValue}>{metrics.sales.unitsSold.toLocaleString()}</Text>
                <Text style={styles.metricSub}>%{metrics.sales.refundRate} iade oranı</Text>
              </View>
            </View>
          </View>
        )}

        {/* 6. GERÇEK STEAM İNCELEME KARTI (HER DURUMDA) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Steam Oyuncu İncelemeleri</Text>
            <Text style={[styles.reviewStatusBadge, { color: metrics.reviews.total > 0 ? COLORS.accent : COLORS.textMuted }]}>
              {metrics.reviews.status}
            </Text>
          </View>

          <View style={styles.twoColGrid}>
            <View style={styles.subMetricBox}>
              <Text style={styles.metricLabel}>Toplam İnceleme</Text>
              <Text style={styles.metricValue}>{metrics.reviews.total}</Text>
              <Text style={styles.metricSub}>
                {metrics.reviews.totalPositive} Pozitif / {metrics.reviews.totalNegative} Negatif
              </Text>
            </View>

            <View style={styles.subMetricBox}>
              <Text style={styles.metricLabel}>Olumlu Oranı</Text>
              <Text style={[styles.metricValue, { color: metrics.reviews.positivePercent >= 70 ? COLORS.accent : COLORS.ocean }]}>
                {metrics.reviews.total > 0 ? `%${metrics.reviews.positivePercent}` : '—'}
              </Text>
              <Text style={styles.metricSub}>Steam onaylı kullanıcılar</Text>
            </View>
          </View>
        </View>

        {/* 7. BÖLGESEL İLGİ DAĞILIMI (TOP ÜLKELER) */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.cardTitle}>Bölgesel İlgi Dağılımı</Text>
            <View style={styles.microBadge}>
              <Text style={styles.microBadgeText}>Steamworks Canlı</Text>
            </View>
          </View>
          <Text style={styles.regionDesc}>
            {isDemo
              ? 'Demoyu en çok oynayan ülkeler (İstek listesi ana oyuna aktarılır):'
              : 'Steamworks resmi tüm zamanlar istek listesi (Wishlist) dağılımı:'}
          </Text>

          {metrics.regions && metrics.regions.length > 0 ? (
            metrics.regions.slice(0, 10).map((reg) => (
              <View key={reg.code} style={styles.regionRow}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={styles.regionCountry}>
                      {reg.country}{' '}
                      <Text style={{ color: COLORS.accent, fontSize: 11, fontWeight: '700' }}>
                        • {reg.sales} İstek
                      </Text>
                    </Text>
                    <Text style={styles.regionPercent}>%{reg.percent}</Text>
                  </View>
                  <View style={styles.regionTrack}>
                    <View style={[styles.regionFill, { width: `${Math.min(100, Math.max(3, reg.percent))}%` }]} />
                  </View>
                </View>
              </View>
            ))
          ) : (
            <Text style={{ color: COLORS.textMuted, fontStyle: 'italic', marginTop: 8 }}>
              Bölgesel veriler yükleniyor...
            </Text>
          )}
        </View>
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
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 10,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  syncBanner: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  syncBannerText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  heroCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.bgCard,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  heroBanner: {
    width: '100%',
    height: 120,
    backgroundColor: '#0c1b26',
  },
  placeholderBanner: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroOverlayContent: {
    padding: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusPillText: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  storeLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  storeLinkText: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
  heroTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroSubText: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  refreshIconBtn: {
    padding: 4,
  },
  mainNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 14,
  },
  bigNumber: {
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  ccuOnlineLabel: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },
  subGrowthText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
    marginRight: 8,
  },
  ccuStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  ccuStatBox: {
    flex: 1,
    alignItems: 'center',
  },
  ccuStatLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '500',
  },
  ccuStatVal: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  dividerVertical: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.borderSubtle,
  },
  accentBadge: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  accentBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  bridgeDescription: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 10,
  },
  conversionBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderSubtle,
    overflow: 'hidden',
    marginBottom: 14,
  },
  conversionBarFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 4,
  },
  metricThreeCol: {
    flexDirection: 'row',
    gap: 8,
  },
  metricCol: {
    flex: 1,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  metricLabelSmall: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
  },
  metricValMedium: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  barChartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 90,
    paddingTop: 10,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barTrack: {
    width: 14,
    height: 60,
    backgroundColor: COLORS.borderSubtle,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 6,
  },
  barLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 6,
  },
  goalRow: {
    marginBottom: 12,
  },
  goalLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  goalPercent: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  projDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 12,
  },
  twoColGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  subMetricBox: {
    flex: 1,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 12,
    padding: 12,
  },
  metricLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  metricValue: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },
  metricSub: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  reviewStatusBadge: {
    fontSize: 12,
    fontWeight: '700',
  },
  regionDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginBottom: 10,
  },
  regionRow: {
    marginBottom: 10,
  },
  regionCountry: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  regionPercent: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  regionTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  regionFill: {
    height: '100%',
    backgroundColor: COLORS.ocean,
    borderRadius: 3,
  },
  apiPromptCard: {
    backgroundColor: '#0c1b26',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.3)',
  },
  apiPromptIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(19, 222, 200, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  apiPromptTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  apiPromptText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    marginTop: 2,
    lineHeight: 14,
  },
  apiPromptBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  apiPromptBtnText: {
    color: '#06090E',
    fontSize: 11,
    fontWeight: '700',
  },
  apiLiveBadge: {
    backgroundColor: 'rgba(19, 222, 200, 0.12)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.35)',
  },
  apiLiveText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  microBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  microBadgeText: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '600',
  },
  // STEAMWORKS PARTNER DASHBOARD STİLLERİ
  steamworksCard: {
    backgroundColor: '#171f26',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#2a3a47',
  },
  steamworksHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  steamworksTitle: {
    color: '#dcdedf',
    fontSize: 15,
    fontWeight: '700',
  },
  rainbowBar: {
    flexDirection: 'row',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginVertical: 10,
    gap: 2,
  },
  rainbowSegment: {
    flex: 1,
    height: '100%',
  },
  steamworksTable: {
    backgroundColor: '#101820',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1e2b37',
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#18222b',
  },
  tableRowAlt: {
    backgroundColor: '#131d26',
  },
  tableLabel: {
    color: '#8f98a0',
    fontSize: 11,
    flex: 1,
  },
  tableVal: {
    color: '#c6d4df',
    fontSize: 11,
    textAlign: 'right',
  },
  tableLink: {
    color: '#67c1f5',
    fontSize: 10,
  },
  recentBarRow: {
    marginTop: 10,
    marginBottom: 4,
  },
  recentBarLabel: {
    color: '#8f98a0',
    fontSize: 9.5,
  },
  recentActive: {
    color: '#67c1f5',
    fontWeight: '700',
  },
  todayBox: {
    backgroundColor: '#101820',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1e2b37',
    padding: 10,
    marginTop: 6,
  },
  todayHeader: {
    color: '#c6d4df',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  todayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 2,
  },
  todayLabel: {
    color: '#8f98a0',
    fontSize: 11,
  },
  todaySubLabel: {
    color: '#67c1f5',
    fontSize: 10.5,
    marginLeft: 6,
  },
  todayBorderTop: {
    borderTopWidth: 1,
    borderTopColor: '#253542',
    marginTop: 4,
    paddingTop: 4,
  },
  todayLabelBold: {
    color: '#dcdedf',
    fontSize: 11,
    fontWeight: '700',
  },
  todayVal: {
    color: '#c6d4df',
    fontSize: 11,
  },
  todayValBold: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
});
