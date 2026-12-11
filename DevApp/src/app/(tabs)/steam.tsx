// src/app/(tabs)/steam.tsx
import React, { useState, useMemo } from 'react';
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

type DetailTab = 'overview' | 'regions' | 'reviews';

interface KpiItem {
  label: string;
  value: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  valueAccent?: boolean;
}

interface TableRowItem {
  label: string;
  value: string;
  highlight?: string;
}

export default function SteamScreen() {
  const {
    activeGame,
    allGames,
    selectGame,
    isApiKeyConfigured,
    partnerIdentity,
    steamMetrics: metrics,
    isLoadingData,
    isGlobalRefreshing,
    globalSyncMessage,
    lastSyncedAt,
    refreshAllAppData,
  } = useGame();

  const [detailTab, setDetailTab] = useState<DetailTab>('overview');

  const isDemo = activeGame?.status === 'demo';
  const isPlaytest = activeGame?.status === 'playtest';
  const isUnreleased = activeGame?.status === 'unreleased';

  const effectiveTab: DetailTab = isPlaytest && detailTab === 'reviews' ? 'overview' : detailTab;

  const trendMax = useMemo(() => {
    if (!metrics || metrics.trendHistory.length === 0) return 1;
    return Math.max(1, ...metrics.trendHistory.map((item) => item.count));
  }, [metrics]);

  const openSteamStore = () => {
    if (!activeGame) return;
    if (activeGame.status === 'playtest') {
      Linking.openURL('https://partner.steamgames.com/');
    } else if (activeGame.steamAppId && /^\d{1,10}$/.test(activeGame.steamAppId)) {
      Linking.openURL(`https://store.steampowered.com/app/${activeGame.steamAppId}/`);
    }
  };

  if (!activeGame) {
    return (
      <View style={styles.container}>
        <HeaderBar />
        <ScrollView contentContainerStyle={styles.onboardingScroll}>
          <View style={styles.onboardingCard}>
            <View style={styles.onboardingIconBox}>
              <Ionicons name="logo-steam" size={28} color={COLORS.accent} />
            </View>
            <Text style={styles.onboardingTitle}>Steamworks Panelini Başlatın</Text>
            <Text style={styles.onboardingDesc}>
              Geliştiricilere özel gizli Wishlist, lisans ve gelir raporlarını görmek için iki adımı tamamlayın:
            </Text>

            <View style={styles.onboardingSteps}>
              <View style={styles.onboardingStepRow}>
                <Ionicons
                  name={isApiKeyConfigured ? 'checkmark-circle' : 'ellipse-outline'}
                  size={18}
                  color={isApiKeyConfigured ? COLORS.success : COLORS.accent}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.onboardingStepTitle}>1. Partner Finansal API Anahtarını Bağla</Text>
                  <Text style={styles.onboardingStepSub}>
                    {partnerIdentity
                      ? `Bağlandı: ${partnerIdentity.partnerName} (Partner #${partnerIdentity.partnerId})`
                      : isApiKeyConfigured
                      ? 'Steamworks Partner API anahtarı bağlı'
                      : 'Araçlar sekmesinden kendi Steamworks anahtarınızı girin'}
                  </Text>
                </View>
              </View>

              <View style={styles.onboardingStepRow}>
                <Ionicons name="ellipse-outline" size={18} color={COLORS.ocean} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.onboardingStepTitle}>2. Kendi Oyununuzu AppID ile Doğrulayın</Text>
                  <Text style={styles.onboardingStepSub}>
                    Üst çubuktaki &quot;Oyun Ekle&quot; butonuna basıp yalnızca kendi Partner hesabınıza ait AppID&apos;yi ekleyin.
                  </Text>
                </View>
              </View>
            </View>

            {!isApiKeyConfigured && (
              <TouchableOpacity
                style={styles.onboardingBtn}
                onPress={() => router.push('/(tabs)/more')}
              >
                <Ionicons name="key-outline" size={16} color={COLORS.bgDark} />
                <Text style={styles.onboardingBtnText}>Araçlar&apos;da API Anahtarını Bağla</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  if (isLoadingData && !metrics) {
    return (
      <View style={styles.container}>
        <HeaderBar />
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={COLORS.accent} />
          <Text style={styles.loadingText}>Steamworks canlı verileri yükleniyor...</Text>
        </View>
      </View>
    );
  }

  if (!metrics) {
    return (
      <View style={styles.container}>
        <HeaderBar />
        <View style={styles.centerBox}>
          <Ionicons name="cloud-offline-outline" size={32} color={COLORS.textMuted} />
          <Text style={styles.loadingText}>Steam verisi henüz alınamadı.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={refreshAllAppData}>
            <Text style={styles.retryBtnText}>Tekrar Dene</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const statusMeta = isDemo
    ? { label: 'Canlı Demo', color: COLORS.success, bg: COLORS.successSoft }
    : isPlaytest
    ? { label: 'Kapalı Playtest', color: COLORS.warning, bg: COLORS.warningSoft }
    : isUnreleased
    ? { label: 'Çıkış Öncesi', color: COLORS.accent, bg: COLORS.accentSoft }
    : { label: 'Tam Sürüm', color: COLORS.success, bg: COLORS.successSoft };

  const demoGame = allGames.find(
    (g) => g.status === 'demo' && (!g.parentAppId || g.parentAppId === activeGame.steamAppId)
  );
  const topCountry = metrics.regions[0];

  // Oyun türüne özel 2x2 KPI Kartları (alakasız metrik yok!)
  const kpiItems: KpiItem[] = isUnreleased
    ? [
        {
          label: 'Aktif İstek Listesi',
          value: metrics.wishlist.total.toLocaleString(),
          sub: `${metrics.wishlist.dailyChange >= 0 ? '+' : ''}${metrics.wishlist.dailyChange} bugün  •  ${metrics.wishlist.weeklyChange >= 0 ? '+' : ''}${metrics.wishlist.weeklyChange} hafta`,
          icon: 'heart-outline',
          color: COLORS.accent,
          valueAccent: true,
        },
        {
          label: 'Topluluk Takipçisi',
          value: metrics.wishlist.followersCount.toLocaleString(),
          sub: 'Resmi Steam topluluk grubu',
          icon: 'people-outline',
          color: COLORS.ocean,
        },
        {
          label: 'Toplam Ekleme',
          value: metrics.wishlist.totalAddsAllTime.toLocaleString(),
          sub: `Silme: ${metrics.wishlist.totalDeletesAllTime.toLocaleString()}`,
          icon: 'trending-up-outline',
          color: COLORS.success,
        },
        {
          label: 'Koruma Oranı',
          value: metrics.wishlist.totalAddsAllTime > 0 ? `%${metrics.wishlist.retentionPercent}` : '—',
          sub: 'Listede kalma başarısı',
          icon: 'shield-checkmark-outline',
          color: COLORS.warning,
        },
      ]
    : isDemo
    ? [
        {
          label: 'Ücretsiz Lisans',
          value: metrics.units.lifetimeFreeLicenses.toLocaleString(),
          sub: `Bugün: +${metrics.units.todayComplimentaryUnits}`,
          icon: 'download-outline',
          color: COLORS.accent,
          valueAccent: true,
        },
        {
          label: 'Anlık Oyuncu',
          value: metrics.ccu.current.toLocaleString(),
          sub: metrics.ccu.current > 0 ? 'Şu an oyunda aktif' : 'Şu an oyunda kimse yok',
          icon: 'pulse-outline',
          color: metrics.ccu.current > 0 ? COLORS.success : COLORS.textMuted,
        },
        {
          label: 'Son 7 Gün Lisans',
          value: metrics.units.last7DaysUnits.toLocaleString(),
          sub: `Son 30 gün: ${metrics.units.last30DaysUnits.toLocaleString()}`,
          icon: 'calendar-outline',
          color: COLORS.ocean,
        },
        {
          label: 'Oyuncu İncelemeleri',
          value: metrics.reviews.total > 0 ? `%${metrics.reviews.positivePercent}` : '—',
          sub: `${metrics.reviews.total} inceleme (${metrics.reviews.totalPositive}+ / ${metrics.reviews.totalNegative}-)`,
          icon: 'star-outline',
          color: COLORS.warning,
        },
      ]
    : isPlaytest
    ? [
        {
          label: 'Aktif Test Lisansı',
          value: metrics.units.lifetimeTotalUnits.toLocaleString(),
          sub: `Bugün: +${metrics.units.todayTotalUnits}`,
          icon: 'key-outline',
          color: COLORS.accent,
          valueAccent: true,
        },
        {
          label: 'Anlık Testçi (CCU)',
          value: metrics.ccu.current.toLocaleString(),
          sub: metrics.ccu.current > 0 ? 'Test oturumu aktif' : 'Aktif testçi yok',
          icon: 'pulse-outline',
          color: metrics.ccu.current > 0 ? COLORS.success : COLORS.textMuted,
        },
        {
          label: 'Son 30 Gün Aktivasyon',
          value: metrics.units.last30DaysUnits.toLocaleString(),
          sub: `Son 7 gün: ${metrics.units.last7DaysUnits.toLocaleString()}`,
          icon: 'time-outline',
          color: COLORS.ocean,
        },
        {
          label: 'Aktif Ülke',
          value: metrics.regions.length.toLocaleString(),
          sub: `${metrics.units.keyRequestsCount} anahtar partisi`,
          icon: 'globe-outline',
          color: COLORS.warning,
        },
      ]
    : [
        {
          label: 'Net Gelir (USD)',
          value: `$${metrics.sales.netRevenueUSD.toLocaleString()}`,
          sub: `Bugün: $${metrics.sales.todayRevenueUSD.toLocaleString()}`,
          icon: 'cash-outline',
          color: COLORS.success,
          valueAccent: true,
        },
        {
          label: 'Brüt Gelir (USD)',
          value: `$${metrics.sales.grossRevenueUSD.toLocaleString()}`,
          sub: `İade oranı: %${metrics.sales.refundRate}`,
          icon: 'wallet-outline',
          color: COLORS.accent,
        },
        {
          label: 'Satılan Birim',
          value: metrics.sales.unitsSold.toLocaleString(),
          sub: `Son 7 gün: +${metrics.units.last7DaysUnits}`,
          icon: 'cart-outline',
          color: COLORS.ocean,
        },
        {
          label: 'Anlık Oyuncu',
          value: metrics.ccu.current.toLocaleString(),
          sub: `Wishlist: ${metrics.wishlist.total.toLocaleString()}`,
          icon: 'pulse-outline',
          color: metrics.ccu.current > 0 ? COLORS.success : COLORS.textMuted,
        },
      ];

  // Oyun türüne özel Steamworks Döküm Tablosu (her türün gerçek Steamworks sütunları!)
  const tableTitle = isUnreleased
    ? 'Çıkış Öncesi Steamworks Özeti'
    : isDemo
    ? 'Demo Steamworks Özeti'
    : isPlaytest
    ? 'Playtest Kapalı Beta Özeti'
    : 'Tam Sürüm Satış & Finans Özeti';

  const detailRows: TableRowItem[] = isUnreleased
    ? [
        {
          label: 'Aktif İstek Listesi (Wishlist)',
          value: metrics.wishlist.total.toLocaleString(),
          highlight: COLORS.accent,
        },
        { label: 'Tüm Zamanlar Ekleme', value: metrics.wishlist.totalAddsAllTime.toLocaleString() },
        { label: 'Tüm Zamanlar Çıkarma', value: metrics.wishlist.totalDeletesAllTime.toLocaleString() },
        {
          label: 'Bugün Ekleme / Çıkarma',
          value: `+${metrics.wishlist.totalAddsToday} / -${metrics.wishlist.totalDeletesToday}`,
        },
        {
          label: 'Son 7 Gün Net Değişim',
          value: `${metrics.wishlist.weeklyChange >= 0 ? '+' : ''}${metrics.wishlist.weeklyChange}`,
        },
        {
          label: 'İstek Koruma Oranı',
          value: metrics.wishlist.totalAddsAllTime > 0 ? `%${metrics.wishlist.retentionPercent}` : '—',
        },
        {
          label: 'Platform (Win / Mac / Linux)',
          value: `${metrics.wishlist.platforms.windows} / ${metrics.wishlist.platforms.mac} / ${metrics.wishlist.platforms.linux}`,
        },
        { label: 'Steam Topluluk Takipçisi', value: metrics.wishlist.followersCount.toLocaleString() },
        { label: 'En Yoğun Ülke', value: topCountry ? `${topCountry.country} (${topCountry.sales})` : '—' },
        { label: 'Planlanan Çıkış', value: metrics.releaseDateText },
      ]
    : isDemo
    ? [
        {
          label: 'Toplam Ücretsiz Lisans (Tüm Zamanlar)',
          value: metrics.units.lifetimeFreeLicenses.toLocaleString(),
          highlight: COLORS.accent,
        },
        { label: 'Bugünkü Yeni Lisanslar', value: metrics.units.todayComplimentaryUnits.toLocaleString() },
        { label: 'Son 7 Gün Toplam Lisans', value: metrics.units.last7DaysUnits.toLocaleString() },
        { label: 'Son 30 Gün Toplam Lisans', value: metrics.units.last30DaysUnits.toLocaleString() },
        { label: 'Anlık Eşzamanlı Oyuncu (CCU)', value: metrics.ccu.current.toLocaleString() },
        {
          label: 'Demo ➔ Ana Oyun İstek Oranı',
          value: metrics.demoStats && metrics.demoStats.demoToWishlistRate > 0
            ? `%${metrics.demoStats.demoToWishlistRate}`
            : '—',
        },
        {
          label: 'En Çok İndirilen Ülke',
          value: topCountry ? `${topCountry.country} (${topCountry.sales})` : '—',
        },
        {
          label: 'Steamworks Paket ID',
          value: metrics.units.packageId ? `#${metrics.units.packageId}` : '—',
        },
        { label: 'Yayın Tarihi & Fiyat', value: `${metrics.releaseDateText} • Ücretsiz` },
      ]
    : isPlaytest
    ? [
        {
          label: 'Toplam Test Aktivasyonu',
          value: metrics.units.lifetimeTotalUnits.toLocaleString(),
          highlight: COLORS.accent,
        },
        { label: 'Bugünkü Yeni Aktivasyon', value: metrics.units.todayTotalUnits.toLocaleString() },
        { label: 'Son 7 Gün Aktivasyon', value: metrics.units.last7DaysUnits.toLocaleString() },
        { label: 'Son 30 Gün Aktivasyon', value: metrics.units.last30DaysUnits.toLocaleString() },
        { label: 'Anlık Oyundaki Testçi (CCU)', value: metrics.ccu.current.toLocaleString() },
        { label: 'Anahtar İsteği / Parti Sayısı', value: metrics.units.keyRequestsCount.toLocaleString() },
        {
          label: 'Steamworks Paket ID',
          value: metrics.units.packageId ? `#${metrics.units.packageId}` : '—',
        },
        {
          label: 'En Yoğun Test Ülkesi',
          value: topCountry ? `${topCountry.country} (${topCountry.sales})` : '—',
        },
      ]
    : [
        {
          label: 'Net Gelir (USD)',
          value: `$${metrics.sales.netRevenueUSD.toLocaleString()}`,
          highlight: COLORS.success,
        },
        { label: 'Brüt Gelir (USD)', value: `$${metrics.sales.grossRevenueUSD.toLocaleString()}` },
        { label: 'Satılan Steam Birimi', value: metrics.units.lifetimeSteamUnits.toLocaleString() },
        { label: 'Ücretsiz / Anahtar Lisansı', value: metrics.units.lifetimeFreeLicenses.toLocaleString() },
        { label: 'İade Edilen Birim', value: `${metrics.units.lifetimeUnitsReturned} (%${metrics.sales.refundRate})` },
        { label: 'Bugünkü Satış Birimi', value: metrics.units.todayTotalUnits.toLocaleString() },
        { label: 'Bugünkü Net Gelir', value: `$${metrics.sales.todayRevenueUSD.toLocaleString()}` },
        { label: 'Son 7 Gün Satış Birimi', value: metrics.units.last7DaysUnits.toLocaleString() },
        { label: 'Aktif İstek Listesi', value: metrics.wishlist.total.toLocaleString() },
        { label: 'Anlık Oyuncu (CCU)', value: metrics.ccu.current.toLocaleString() },
      ];

  const wishlistGoalPct = Math.min(100, Math.round((metrics.wishlist.total / 20000) * 100));

  const availableTabs: { key: DetailTab; label: string }[] = isPlaytest
    ? [
        { key: 'overview', label: 'Özet' },
        { key: 'regions', label: 'Bölgeler' },
      ]
    : [
        { key: 'overview', label: 'Özet' },
        { key: 'regions', label: 'Bölgeler' },
        { key: 'reviews', label: 'İncelemeler' },
      ];

  const trendTitle = isUnreleased
    ? 'Son 7 Gün İstek Listesi Trendi'
    : isDemo
    ? 'Son 7 Gün Demo Aktivasyonları'
    : isPlaytest
    ? 'Son 7 Gün Playtest Aktivasyonları'
    : 'Son 7 Gün Satış Birimi Trendi';

  const regionTitle = isUnreleased
    ? 'Bölgesel İstek Listesi Dağılımı'
    : isDemo
    ? 'Bölgesel Demo Lisans Dağılımı'
    : isPlaytest
    ? 'Bölgesel Playtest Aktivasyonları'
    : 'Bölgesel Satış & İlgi Dağılımı';

  const regionUnitLabel = isUnreleased ? 'istek' : isDemo || isPlaytest ? 'lisans' : 'birim';

  return (
    <View style={styles.container}>
      <HeaderBar />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isGlobalRefreshing}
            onRefresh={refreshAllAppData}
            tintColor={COLORS.accent}
          />
        }
      >
        {globalSyncMessage && (
          <View style={styles.toastRow}>
            <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.accent} />
            <Text style={styles.toastText}>{globalSyncMessage}</Text>
          </View>
        )}

        {/* 1. YUMUŞAK HERO KAPAK KARTI */}
        <View style={styles.heroCard}>
          {metrics.headerImage ? (
            <Image source={{ uri: metrics.headerImage }} style={styles.heroImage} />
          ) : (
            <View style={[styles.heroImage, styles.heroPlaceholder]}>
              <Ionicons name="logo-steam" size={32} color={COLORS.ocean} />
            </View>
          )}

          <View style={styles.heroBody}>
            <View style={styles.heroTopLine}>
              <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
                <View style={[styles.statusDot, { backgroundColor: statusMeta.color }]} />
                <Text style={[styles.statusText, { color: statusMeta.color }]}>
                  {statusMeta.label}
                </Text>
              </View>

              <View style={styles.heroIcons}>
                <TouchableOpacity
                  style={styles.softIconBtn}
                  onPress={refreshAllAppData}
                  activeOpacity={0.75}
                >
                  <Ionicons name="refresh-outline" size={16} color={COLORS.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.softIconBtn}
                  onPress={openSteamStore}
                  activeOpacity={0.75}
                >
                  <Ionicons name="open-outline" size={15} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.heroTitle}>{metrics.gameName}</Text>
            <Text style={styles.heroMeta}>
              AppID {metrics.appId}  •  {metrics.releaseDateText}
              {lastSyncedAt ? `  •  Son yenileme ${lastSyncedAt}` : ''}
            </Text>
          </View>
        </View>

        {/* 2. SAKİN CANLI BAĞLANTI ÇUBUĞU */}
        {!isApiKeyConfigured ? (
          <TouchableOpacity
            style={styles.apiPromptRow}
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/more')}
          >
            <View style={styles.apiPromptLeft}>
              <Ionicons name="key-outline" size={16} color={COLORS.accent} />
              <Text style={styles.apiPromptText}>
                Canlı Steamworks verileri için API anahtarınızı bağlayın
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color={COLORS.accent} />
          </TouchableOpacity>
        ) : (
          <View style={styles.liveChip}>
            <View style={[styles.statusDot, { backgroundColor: COLORS.success }]} />
            <Text style={styles.liveChipText} numberOfLines={1}>
              {metrics.partnerApiMessage || 'Steamworks Partner API Canlı Bağlı'}
            </Text>
          </View>
        )}

        {/* 3. OYUN TÜRÜNE ÖZEL 2x2 KPI IZGARASI */}
        <View style={styles.kpiGrid}>
          {kpiItems.map((item) => (
            <View key={item.label} style={styles.kpiTile}>
              <View style={styles.kpiHeader}>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  {item.label}
                </Text>
                <Ionicons name={item.icon} size={15} color={item.color} />
              </View>
              <Text
                style={[
                  styles.kpiValue,
                  item.valueAccent ? { color: item.color } : undefined,
                ]}
              >
                {item.value}
              </Text>
              <Text style={styles.kpiSub} numberOfLines={1}>
                {item.sub}
              </Text>
            </View>
          ))}
        </View>

        {/* 4. YUMUŞAK SEKME SEÇİCİ */}
        <View style={styles.segmentWrap}>
          {availableTabs.map((tab) => {
            const active = effectiveTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => setDetailTab(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 5A. ÖZET PANELİ */}
        {effectiveTab === 'overview' && (
          <View style={{ gap: 14 }}>
            {isUnreleased && (
              <View style={styles.card}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>Lansman Hedefi</Text>
                  <Text style={styles.accentValue}>%{wishlistGoalPct}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${wishlistGoalPct}%` }]} />
                </View>
                <Text style={styles.cardSubtle}>
                  {metrics.wishlist.total.toLocaleString()} / 20.000 hedef istek listesi
                </Text>
              </View>
            )}

            {isDemo && metrics.demoStats && (
              <View style={styles.card}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>Demo ➔ Ana Oyun İstek Oranı</Text>
                  <Text style={styles.accentValue}>%{metrics.demoStats.demoToWishlistRate}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.min(100, metrics.demoStats.demoToWishlistRate)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.cardSubtle}>
                  {metrics.units.lifetimeFreeLicenses.toLocaleString()} toplam demo lisansı üzerinden
                </Text>
              </View>
            )}

            {metrics.trendHistory.length > 0 && (
              <View style={styles.card}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>{trendTitle}</Text>
                  <Text style={styles.cardSubtle}>Günlük</Text>
                </View>
                <View style={styles.barChartRow}>
                  {metrics.trendHistory.map((item, idx) => {
                    const pct = item.count > 0 ? Math.max(12, Math.round((item.count / trendMax) * 100)) : 6;
                    return (
                      <View key={`${item.label}-${idx}`} style={styles.barCol}>
                        <Text style={styles.barCountText}>{item.count}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: `${pct}%`,
                                opacity: item.count > 0 ? 1 : 0.25,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.barLabel}>{item.label}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Oyun Türüne Özel Temiz Steamworks Tablosu */}
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>{tableTitle}</Text>
                {isUnreleased && demoGame && (
                  <TouchableOpacity onPress={() => selectGame(demoGame.id)}>
                    <Text style={styles.switchDemoText}>Demo&apos;ya Geç →</Text>
                  </TouchableOpacity>
                )}
              </View>

              {detailRows.map((row, idx) => (
                <View
                  key={row.label}
                  style={[styles.detailRow, idx === detailRows.length - 1 && { borderBottomWidth: 0 }]}
                >
                  <Text style={styles.detailLabel}>{row.label}</Text>
                  <Text
                    style={[
                      styles.detailVal,
                      row.highlight ? { color: row.highlight, fontWeight: '700' } : undefined,
                    ]}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 5B. BÖLGESEL İLGİ & DİL PANELİ */}
        {effectiveTab === 'regions' && (
          <View style={{ gap: 14 }}>
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>{regionTitle}</Text>
                <Text style={styles.cardSubtle}>İlk 10 Ülke</Text>
              </View>
              {metrics.regions && metrics.regions.length > 0 ? (
                <View style={{ gap: 12, marginTop: 6 }}>
                  {metrics.regions.slice(0, 10).map((reg) => (
                    <View key={reg.code}>
                      <View style={styles.regionTop}>
                        <Text style={styles.regionName}>{reg.country}</Text>
                        <Text style={styles.regionStats}>
                          {reg.sales.toLocaleString()} {regionUnitLabel}  •{' '}
                          <Text style={{ color: COLORS.accent }}>%{reg.percent}</Text>
                        </Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${Math.min(100, Math.max(4, reg.percent))}%` },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyText}>Bu oyun için bölgesel veri bulunamadı.</Text>
              )}
            </View>

            {/* Çıkış öncesi oyunda canlı Dil Dağılımı */}
            {isUnreleased && metrics.wishlist.languages.length > 0 && (
              <View style={styles.card}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>Dil Tercihi Dağılımı</Text>
                  <Text style={styles.cardSubtle}>Canlı Wishlist</Text>
                </View>
                <View style={{ gap: 10, marginTop: 4 }}>
                  {metrics.wishlist.languages.map((lang) => (
                    <View key={lang.name}>
                      <View style={styles.regionTop}>
                        <Text style={styles.regionName}>{lang.name}</Text>
                        <Text style={styles.regionStats}>
                          {lang.count}  •  <Text style={{ color: COLORS.accent }}>%{lang.percent}</Text>
                        </Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.min(100, Math.max(4, lang.percent))}%`,
                              backgroundColor: COLORS.ocean,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* 5C. İNCELEMELER PANELİ */}
        {effectiveTab === 'reviews' && !isPlaytest && (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.cardTitle}>Oyuncu İncelemeleri</Text>
              <Text style={styles.accentValue}>{metrics.reviews.status}</Text>
            </View>

            <View style={styles.reviewMetricsRow}>
              <View style={styles.reviewBox}>
                <Text style={styles.reviewNum}>{metrics.reviews.total}</Text>
                <Text style={styles.reviewLbl}>Toplam</Text>
              </View>
              <View style={styles.reviewBox}>
                <Text style={[styles.reviewNum, { color: COLORS.success }]}>
                  {metrics.reviews.totalPositive}
                </Text>
                <Text style={styles.reviewLbl}>Pozitif</Text>
              </View>
              <View style={styles.reviewBox}>
                <Text style={[styles.reviewNum, { color: COLORS.danger }]}>
                  {metrics.reviews.totalNegative}
                </Text>
                <Text style={styles.reviewLbl}>Negatif</Text>
              </View>
            </View>

            {metrics.reviews.total > 0 && (
              <View style={{ marginTop: 14 }}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${metrics.reviews.positivePercent}%`,
                        backgroundColor: COLORS.success,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.cardSubtle}>
                  Onaylı Steam kullanıcılarının %{metrics.reviews.positivePercent}&apos;i olumlu değerlendirdi
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 6. GRAFİK MERKEZİ KISAYOLU */}
        <TouchableOpacity
          style={styles.analyticsLinkRow}
          activeOpacity={0.8}
          onPress={() => router.push('/analytics')}
        >
          <View style={styles.apiPromptLeft}>
            <Ionicons name="bar-chart-outline" size={16} color={COLORS.accent} />
            <Text style={styles.analyticsLinkTitle}>Detaylı Analiz Grafiklerini Görüntüle</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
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
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryBtnText: {
    color: COLORS.accent,
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 42,
    gap: 14,
  },
  toastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  toastText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: 132,
    resizeMode: 'cover',
  },
  heroPlaceholder: {
    backgroundColor: COLORS.bgCardSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroBody: {
    padding: 16,
  },
  heroTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  softIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.bgCardSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  heroMeta: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 3,
  },
  apiPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  apiPromptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  apiPromptText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCardSubtle,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  liveChipText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '500',
    flex: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiTile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 15,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  kpiLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  kpiValue: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  kpiSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 4,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.bgCard,
  },
  segmentText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  cardSubtle: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 6,
  },
  accentValue: {
    color: COLORS.accent,
    fontSize: 13.5,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.bgCardSubtle,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 106,
    gap: 8,
    marginTop: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barCountText: {
    color: COLORS.textSecondary,
    fontSize: 9.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: '64%',
    backgroundColor: COLORS.bgCardSubtle,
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
    fontWeight: '600',
    marginTop: 6,
  },
  switchDemoText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 10,
  },
  detailLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    flex: 1,
  },
  detailVal: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
  },
  regionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  regionName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  regionStats: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 6,
  },
  reviewMetricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  reviewBox: {
    flex: 1,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  reviewNum: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  reviewLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 3,
  },
  analyticsLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  analyticsLinkTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  onboardingScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  onboardingCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
  },
  onboardingIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  onboardingTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  onboardingDesc: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 18,
  },
  onboardingSteps: {
    width: '100%',
    gap: 12,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  onboardingStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  onboardingStepTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  onboardingStepSub: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  onboardingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accent,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    width: '100%',
  },
  onboardingBtnText: {
    color: COLORS.bgDark,
    fontSize: 13,
    fontWeight: '800',
  },
});
