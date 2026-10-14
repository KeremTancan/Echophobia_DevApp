// src/app/(tabs)/steam.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import { ECHOPHOBIA_STEAM_METRICS } from '../../services/steamService';

export default function SteamScreen() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('7d');
  const metrics = ECHOPHOBIA_STEAM_METRICS;

  return (
    <View style={styles.container}>
      <HeaderBar />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Başlık & Sade Zaman Seçici */}
        <View style={styles.topFilterRow}>
          <View>
            <Text style={styles.screenTitle}>Steamworks</Text>
            <Text style={styles.screenSubtitle}>App ID: {metrics.appId}</Text>
          </View>

          <View style={styles.pillGroup}>
            {(['7d', '30d', 'all'] as const).map((range) => (
              <TouchableOpacity
                key={range}
                style={[styles.pill, timeRange === range && styles.pillActive]}
                onPress={() => setTimeRange(range)}
              >
                <Text style={[styles.pillText, timeRange === range && styles.pillTextActive]}>
                  {range === '7d' ? '7 Gün' : range === '30d' ? '30 Gün' : 'Tümü'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 1. Wishlist Kartı */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Wishlist (İstek Listesi)</Text>
            <Text style={styles.accentBadgeText}>%14.8 Dönüşüm</Text>
          </View>

          <View style={styles.mainNumberRow}>
            <Text style={styles.bigNumber}>{metrics.wishlist.total.toLocaleString()}</Text>
            <Text style={styles.subGrowthText}>+{metrics.wishlist.dailyChange} son 24s</Text>
          </View>

          {/* Sadeleştirilmiş Soft Haftalık Bar Trendi */}
          <View style={styles.chartArea}>
            <View style={styles.barChartRow}>
              {metrics.wishlistHistory.map((item, idx) => {
                const heightPercent = 25 + idx * 12;
                return (
                  <View key={item.date} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { height: `${heightPercent}%` }]} />
                    </View>
                    <Text style={styles.barLabel}>{item.date}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* 2. Satış ve Gelir Kartı */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Satış & Hakediş</Text>

          <View style={styles.twoColGrid}>
            <View style={styles.subMetricBox}>
              <Text style={styles.metricLabel}>Net Gelir (Tahmini)</Text>
              <Text style={[styles.metricValue, { color: COLORS.accent }]}>
                ${metrics.sales.netRevenueUSD.toLocaleString()}
              </Text>
              <Text style={styles.metricSub}>Vergi & komisyon sonrası</Text>
            </View>

            <View style={styles.subMetricBox}>
              <Text style={styles.metricLabel}>Satılan Kopya</Text>
              <Text style={styles.metricValue}>{metrics.sales.unitsSold.toLocaleString()}</Text>
              <Text style={styles.metricSub}>%{metrics.sales.refundRate} iade oranı</Text>
            </View>
          </View>

          <View style={styles.softInfoRow}>
            <Text style={styles.infoRowText}>
              Brüt Satış: <Text style={{ color: COLORS.textPrimary }}>${metrics.sales.grossRevenueUSD.toLocaleString()}</Text>
            </Text>
            <Text style={styles.infoRowText}>
              Ort. Oynanış: <Text style={{ color: COLORS.textPrimary }}>{metrics.sales.averagePlaytimeHours} saat</Text>
            </Text>
          </View>
        </View>

        {/* 3. CCU ve Oyuncu Hareketi */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Eşzamanlı Oyuncu (CCU)</Text>

          <View style={styles.ccuRow}>
            <View style={styles.ccuCol}>
              <Text style={styles.ccuValAccent}>{metrics.ccu.current}</Text>
              <Text style={styles.ccuLbl}>Şuan Oyunda</Text>
            </View>
            <View style={styles.ccuDivider} />
            <View style={styles.ccuCol}>
              <Text style={styles.ccuVal}>{metrics.ccu.peak24h}</Text>
              <Text style={styles.ccuLbl}>24s Zirvesi</Text>
            </View>
            <View style={styles.ccuDivider} />
            <View style={styles.ccuCol}>
              <Text style={styles.ccuVal}>{metrics.ccu.allTimePeak}</Text>
              <Text style={styles.ccuLbl}>Tüm Zamanlar</Text>
            </View>
          </View>
        </View>

        {/* 4. Bölgesel Satış Dağılımı */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Bölgesel Dağılım</Text>

          {metrics.regions.slice(0, 4).map((reg) => (
            <View key={reg.country} style={styles.regionItem}>
              <View style={styles.regionHeader}>
                <Text style={styles.regionName}>{reg.country}</Text>
                <Text style={styles.regionPercent}>%{reg.percent}</Text>
              </View>
              <View style={styles.regionTrack}>
                <View style={[styles.regionBar, { width: `${reg.percent * 2.2}%` }]} />
              </View>
            </View>
          ))}
        </View>

        {/* 5. İnceleme Skoru */}
        <View style={styles.reviewSoftCard}>
          <View style={styles.reviewStarBadge}>
            <Ionicons name="star" size={16} color="#FFD166" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.reviewTitle}>%{metrics.reviews.positivePercent} {metrics.reviews.status}</Text>
            <Text style={styles.reviewMeta}>{metrics.reviews.total} oyuncu değerlendirmesi</Text>
          </View>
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
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 40,
    gap: 14,
  },
  topFilterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  screenTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  pillGroup: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgCard,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  pillActive: {
    backgroundColor: COLORS.bgCardHover,
  },
  pillText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  pillTextActive: {
    color: COLORS.accent,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  accentBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '600',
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
  },
  subGrowthText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 12,
  },
  chartArea: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  barChartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 55,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  barTrack: {
    width: 10,
    height: 38,
    backgroundColor: COLORS.bgDark,
    borderRadius: 5,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    backgroundColor: COLORS.accent,
    borderRadius: 5,
  },
  barLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 6,
  },
  twoColGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  subMetricBox: {
    flex: 1,
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  metricLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginBottom: 4,
  },
  metricValue: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  metricSub: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 4,
  },
  softInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  infoRowText: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  ccuRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 6,
  },
  ccuCol: {
    alignItems: 'center',
  },
  ccuValAccent: {
    color: COLORS.accent,
    fontSize: 24,
    fontWeight: '800',
  },
  ccuVal: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  ccuLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  ccuDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.borderSubtle,
  },
  regionItem: {
    marginBottom: 10,
  },
  regionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  regionName: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  regionPercent: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  regionTrack: {
    height: 5,
    backgroundColor: COLORS.bgDark,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  regionBar: {
    height: '100%',
    backgroundColor: COLORS.ocean,
    borderRadius: 2.5,
  },
  reviewSoftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  reviewStarBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 209, 102, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  reviewMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});
