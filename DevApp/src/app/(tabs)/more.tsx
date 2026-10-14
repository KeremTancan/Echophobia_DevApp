// src/app/(tabs)/more.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';

export default function MoreScreen() {
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [telemetrySync, setTelemetrySync] = useState(true);

  return (
    <View style={styles.container}>
      <HeaderBar />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Stüdyo & Profil */}
        <View style={styles.devCard}>
          <View style={styles.avatar}>
            <Ionicons name="sparkles" size={20} color={COLORS.accent} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.devName}>Romate Games</Text>
            <Text style={styles.devSub}>Indie Dev Platform • Pro</Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>Steamworks</Text>
          </View>
        </View>

        {/* Çoklu Oyun Yönetimi */}
        <Text style={styles.sectionTitle}>Projeler & Anahtarlar</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.menuRow}>
            <Text style={styles.menuLabel}>Yeni Proje Tanımla</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.menuRow}>
            <Text style={styles.menuLabel}>API & Webhook Entegrasyonları</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Çökme Raporları */}
        <Text style={styles.sectionTitle}>Kararlılık & Çökme</Text>
        <View style={styles.card}>
          <View style={styles.stabilityRow}>
            <Text style={styles.stabilityLabel}>Crash-Free Oranı</Text>
            <Text style={styles.stabilityVal}>%99.4</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.crashItem}>
            <View style={styles.crashDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.crashTitle}>AudioOcclusionManager: NullRef</Text>
              <Text style={styles.crashSub}>Construction haritasında • 14 oyuncu</Text>
            </View>
            <Text style={styles.crashTime}>Dün</Text>
          </View>
        </View>

        {/* Canlı Alarmlar */}
        <Text style={styles.sectionTitle}>Bildirim & Senkron</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Kritik CCU & Çökme Alarmları</Text>
              <Text style={styles.switchSub}>Anormal düşüşlerde bildirim al</Text>
            </View>
            <Switch
              value={alertsEnabled}
              onValueChange={setAlertsEnabled}
              trackColor={{ false: COLORS.bgDark, true: COLORS.primary }}
              thumbColor={alertsEnabled ? COLORS.accent : COLORS.textMuted}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Canlı Telemetri Senkronu</Text>
              <Text style={styles.switchSub}>Google Drive verilerini arka planda güncelle</Text>
            </View>
            <Switch
              value={telemetrySync}
              onValueChange={setTelemetrySync}
              trackColor={{ false: COLORS.bgDark, true: COLORS.primary }}
              thumbColor={telemetrySync ? COLORS.accent : COLORS.textMuted}
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>DevApp Companion • v1.0.0 Pro</Text>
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
    gap: 12,
  },
  devCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.bgCardHover,
    justifyContent: 'center',
    alignItems: 'center',
  },
  devName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  devSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  statusPill: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusPillText: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '700',
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  menuLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderSubtle,
    marginVertical: 10,
  },
  stabilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stabilityLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  stabilityVal: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  crashItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  crashDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.danger,
    marginRight: 10,
  },
  crashTitle: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  crashSub: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  crashTime: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginLeft: 8,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  switchSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 10,
  },
  footerText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
});
