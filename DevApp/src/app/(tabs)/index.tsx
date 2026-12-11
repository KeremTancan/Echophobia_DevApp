// src/app/(tabs)/index.tsx
import React from 'react';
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
import { useGame } from '../../context/GameContext';

export default function OverviewScreen() {
  const {
    activeGame,
    isApiKeyConfigured,
    partnerIdentity,
    steamMetrics: steam,
    telemetryStats: telemetry,
    isGlobalRefreshing,
    globalSyncMessage,
    refreshAllAppData,
  } = useGame();

  const latestMatch = telemetry.recentMatches[0];
  const isDemo = activeGame?.status === 'demo';
  const isPlaytest = activeGame?.status === 'playtest';
  const isUnreleased = activeGame?.status === 'unreleased';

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
          <View style={styles.syncToast}>
            <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.accent} />
            <Text style={styles.syncToastText}>{globalSyncMessage}</Text>
          </View>
        )}

        {/* Hero Steam Card veya Kurulum Rehberi */}
        {!activeGame ? (
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <Text style={styles.heroSub}>Geliştirici Kurulumu</Text>
              <View style={styles.softTrendBadge}>
                <Ionicons name="shield-checkmark-outline" size={12} color={COLORS.accent} />
                <Text style={styles.softTrendText}>
                  {partnerIdentity ? `Partner #${partnerIdentity.partnerId}` : 'Partner Doğrulama'}
                </Text>
              </View>
            </View>
            <Text style={[styles.heroMainValue, { fontSize: 22, marginVertical: 8 }]}>
              {isApiKeyConfigured ? 'İlk Oyununuzu Ekleyin' : 'Steamworks Anahtarınızı Bağlayın'}
            </Text>
            <Text style={{ color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 18, marginBottom: 14 }}>
              {isApiKeyConfigured
                ? 'Üst çubuktaki "Oyun Ekle" butonuna basarak yalnızca kendi Steamworks Partner hesabınıza ait AppID ile projenizi doğrulayın.'
                : 'Kendi stüdyo oyunlarınızın gizli Steamworks verilerini çekmek için Araçlar sekmesinden Partner Finansal API Anahtarınızı bağlayın.'}
            </Text>
            {!isApiKeyConfigured && (
              <TouchableOpacity
                style={styles.setupCtaBtn}
                onPress={() => router.push('/(tabs)/more')}
              >
                <Ionicons name="key-outline" size={15} color={COLORS.bgDark} />
                <Text style={styles.setupCtaText}>Araçlar&apos;da API Anahtarını Bağla</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroSub}>
              {isDemo
                ? 'Demo Ücretsiz Lisans Havuzu'
                : isPlaytest
                ? 'Playtest Aktif Test Lisansları'
                : isUnreleased
                ? 'Toplam Steam Wishlist'
                : 'Net Hakediş Geliri'}
            </Text>
            <View style={styles.softTrendBadge}>
              <Ionicons
                name={isDemo || isPlaytest ? 'pulse' : 'trending-up'}
                size={12}
                color={COLORS.accent}
              />
              <Text style={styles.softTrendText}>
                {isDemo
                  ? `${steam?.ccu?.current ?? activeGame.activePlayersCCU} Online`
                  : isPlaytest
                  ? `${steam?.ccu?.current ?? activeGame.activePlayersCCU} Testçi Online`
                  : isUnreleased
                  ? `${(steam?.wishlist?.dailyChange ?? 0) >= 0 ? '+' : ''}${steam?.wishlist?.dailyChange ?? 0} bugün`
                  : `+$${(steam?.sales?.todayRevenueUSD ?? 0).toLocaleString()} bugün`}
              </Text>
            </View>
          </View>

          <Text style={styles.heroMainValue}>
            {isDemo
              ? `${(steam?.units?.lifetimeFreeLicenses ?? activeGame.steamworksStats?.lifetimeFreeLicenses ?? 0).toLocaleString()} Lisans`
              : isPlaytest
              ? `${(steam?.units?.lifetimeTotalUnits ?? activeGame.steamworksStats?.lifetimeTotalUnits ?? 0).toLocaleString()} Lisans`
              : isUnreleased
              ? (steam?.wishlist?.total ?? activeGame.totalWishlists ?? 0).toLocaleString()
              : `$${(steam?.sales?.netRevenueUSD ?? 0).toLocaleString()}`}
          </Text>

          {/* 3'lü Soft Alt Metrik Şeridi (Türe Özel Canlı Değerler) */}
          <View style={styles.heroStatsRow}>
            {isDemo ? (
              <>
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Son 7 Gün</Text>
                  <Text style={[styles.heroStatVal, { color: COLORS.accent }]}>
                    +{(steam?.units?.last7DaysUnits ?? 0).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Dönüşüm</Text>
                  <Text style={styles.heroStatVal}>
                    {steam?.demoStats?.demoToWishlistRate ? `%${steam.demoStats.demoToWishlistRate}` : '—'}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>İncelemeler</Text>
                  <Text style={styles.heroStatVal}>
                    {steam?.reviews?.total ? `%${steam.reviews.positivePercent}` : '—'}
                  </Text>
                </View>
              </>
            ) : isPlaytest ? (
              <>
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Test Paketi</Text>
                  <Text style={[styles.heroStatVal, { color: COLORS.accent }]}>
                    {steam?.units?.packageId ? `#${steam.units.packageId}` : 'Playtest'}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Son 30 Gün</Text>
                  <Text style={styles.heroStatVal}>
                    {(steam?.units?.last30DaysUnits ?? 0).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Aktif Ülke</Text>
                  <Text style={styles.heroStatVal}>
                    {steam?.regions?.length ?? 0}
                  </Text>
                </View>
              </>
            ) : isUnreleased ? (
              <>
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Planlanan Çıkış</Text>
                  <Text style={[styles.heroStatVal, { color: COLORS.accent }]}>
                    {steam?.releaseDateText || activeGame.releaseDateText || 'Yakında'}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Takipçi</Text>
                  <Text style={styles.heroStatVal}>
                    {steam?.wishlist?.followersCount?.toLocaleString() ?? '0'}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Hedef İlerleme</Text>
                  <Text style={styles.heroStatVal}>
                    %{Math.min(100, Math.round(((steam?.wishlist?.total ?? activeGame.totalWishlists ?? 0) / 20000) * 100))}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Anlık CCU</Text>
                  <Text style={[styles.heroStatVal, { color: COLORS.accent }]}>{steam?.ccu?.current ?? 0}</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>Satılan Adet</Text>
                  <Text style={styles.heroStatVal}>{steam?.sales?.unitsSold?.toLocaleString() ?? '0'}</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatLabel}>İncelemeler</Text>
                  <Text style={styles.heroStatVal}>
                    {steam?.reviews?.total ? `%${steam.reviews.positivePercent}` : '—'}
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>
        )}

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

        {/* 3. Bölüm: Son Karşılaşma & NLP Mikro Özeti (Stack Detay Geçişli) */}
        {latestMatch && (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push({ pathname: '/match/[id]', params: { id: latestMatch.id } })}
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
                {latestMatch.mapName} • {latestMatch.batteriesPlaced}/{latestMatch.totalBatteries} Batarya • {latestMatch.downedCount} Düşürme
              </Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
            </View>
          </TouchableOpacity>
        )}

        {/* 4. Bölüm: Hızlı Geliştirici Modülleri (Grafikler & CRUD Görevler) */}
        <View style={styles.quickNavRow}>
          <TouchableOpacity
            style={styles.quickNavCard}
            activeOpacity={0.8}
            onPress={() => router.push('/analytics')}
          >
            <Ionicons name="bar-chart-outline" size={18} color={COLORS.ocean} />
            <Text style={styles.quickNavTitle}>Analiz Grafikleri</Text>
            <Text style={styles.quickNavSub}>Harita, Wishlist & Dağılım</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickNavCard}
            activeOpacity={0.8}
            onPress={() => router.push('/tasks')}
          >
            <Ionicons name="checkbox-outline" size={18} color={COLORS.accent} />
            <Text style={styles.quickNavTitle}>Görev & Bug Takibi</Text>
            <Text style={styles.quickNavSub}>Ekle, Güncelle, Yönet</Text>
          </TouchableOpacity>
        </View>

        {/* 5. Bölüm: AI Copilot Soft Tavsiye Kutusu */}
        <TouchableOpacity
          style={styles.copilotSoftCard}
          activeOpacity={0.8}
          onPress={() => router.push('/(tabs)/copilot')}
        >
          <View style={styles.copilotTopRow}>
            <Ionicons name="sparkles" size={14} color={COLORS.accent} />
            <Text style={styles.copilotTag}>Copilot İçgörüsü</Text>
          </View>
          <Text style={styles.copilotBody}>
            Canlı telemetri ve Steam verilerini sohbet içinde sorgulayarak anlık analiz grafikleri oluşturabilirsiniz.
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
  quickNavRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickNavCard: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 4,
  },
  quickNavTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  quickNavSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
  },
  syncToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  syncToastText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  setupCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accent,
    paddingVertical: 11,
    borderRadius: 12,
  },
  setupCtaText: {
    color: COLORS.bgDark,
    fontSize: 12.5,
    fontWeight: '800',
  },
});
