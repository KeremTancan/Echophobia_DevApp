// src/app/(tabs)/more.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import { useGame } from '../../context/GameContext';
import { useAuth } from '../../context/AuthContext';
import { useDevTasks } from '../../hooks/useDevTasks';
import { testSteamworksApiKey } from '../../services/steamService';

export default function MoreScreen() {
  const {
    steamworksApiKey,
    setSteamworksApiKey,
    isApiKeyConfigured,
    partnerIdentity,
  } = useGame();
  const { user, logout, refreshSteamProfile } = useAuth();
  const { stats: taskStats } = useDevTasks();

  const [apiKeyInput, setApiKeyInput] = useState(steamworksApiKey);
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [refreshingProfile, setRefreshingProfile] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [telemetrySync, setTelemetrySync] = useState(true);

  const handleTestAndSaveKey = async () => {
    if (!apiKeyInput.trim()) {
      setSteamworksApiKey('', null);
      setTestResult({ success: false, message: 'Partner anahtarı temizlendi.' });
      return;
    }

    setTestingKey(true);
    setTestResult(null);

    try {
      const res = await testSteamworksApiKey(apiKeyInput.trim());
      setTestResult(res);
      if (res.success) {
        setSteamworksApiKey(apiKeyInput.trim(), res.partnerIdentity || null);
      }
    } catch {
      setTestResult({ success: false, message: 'Bağlantı hatası oluştu.' });
    } finally {
      setTestingKey(false);
    }
  };

  const handleRefreshProfile = async () => {
    setRefreshingProfile(true);
    try {
      await refreshSteamProfile(steamworksApiKey);
    } finally {
      setRefreshingProfile(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Steam Oturumunu Kapat',
      `${user?.personaName || 'Geliştirici'} hesabından çıkış yapmak istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Çıkış Yap',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/login');
          },
        },
      ]
    );
  };

  const onlineDotColor =
    user?.onlineState === 'in-game'
      ? COLORS.success
      : user?.onlineState === 'online'
      ? COLORS.accent
      : COLORS.textMuted;

  return (
    <View style={styles.container}>
      <HeaderBar />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Gerçek Steam Geliştirici Profili */}
        <View style={styles.devCard}>
          <View style={styles.avatarWrap}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.steamAvatar} />
            ) : (
              <View style={styles.avatar}>
                <Ionicons name="logo-steam" size={22} color={COLORS.accent} />
              </View>
            )}
            <View style={[styles.onlineDot, { backgroundColor: onlineDotColor }]} />
          </View>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.devName} numberOfLines={1}>
              {user?.personaName || 'Steam Geliştirici'}
            </Text>
            <Text style={styles.devSub} numberOfLines={1}>
              SteamID64: {user?.steamId64 || '—'}
            </Text>
            {!!user?.memberSince && (
              <Text style={styles.devMeta}>Steam Üyeliği: {user.memberSince}</Text>
            )}
          </View>

          <TouchableOpacity
            style={styles.profileActionBtn}
            onPress={handleRefreshProfile}
            disabled={refreshingProfile}
          >
            {refreshingProfile ? (
              <ActivityIndicator size="small" color={COLORS.accent} />
            ) : (
              <Ionicons name="refresh-outline" size={16} color={COLORS.accent} />
            )}
          </TouchableOpacity>
        </View>

        {/* Steam Oturumu Çıkış Butonu */}
        <TouchableOpacity style={styles.logoutBtnFull} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={15} color={COLORS.danger} />
          <Text style={styles.logoutBtnText}>Steam Oturumunu Kapat (Çıkış Yap)</Text>
        </TouchableOpacity>

        {/* GELİŞTİRİCİ MODÜLLERİ (CRUD & ANALİZ GRAFİKLERİ) */}
        <Text style={styles.sectionTitle}>Geliştirici Araçları & Analiz</Text>
        <View style={styles.moduleRow}>
          <TouchableOpacity
            style={styles.moduleCard}
            activeOpacity={0.8}
            onPress={() => router.push('/tasks')}
          >
            <View style={styles.moduleIconBox}>
              <Ionicons name="checkbox-outline" size={20} color={COLORS.accent} />
            </View>
            <Text style={styles.moduleTitle}>Görev & Bug Takibi</Text>
            <Text style={styles.moduleSub}>
              {taskStats.open + taskStats.inProgress} aktif • {taskStats.done} çözüldü
            </Text>
            <View style={styles.moduleLinkRow}>
              <Text style={styles.moduleLinkText}>CRUD Panelini Aç</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.accent} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.moduleCard}
            activeOpacity={0.8}
            onPress={() => router.push('/analytics')}
          >
            <View style={[styles.moduleIconBox, { backgroundColor: COLORS.oceanSoft }]}>
              <Ionicons name="bar-chart-outline" size={20} color={COLORS.ocean} />
            </View>
            <Text style={styles.moduleTitle}>Analiz Grafikleri</Text>
            <Text style={styles.moduleSub}>Harita, Wishlist & Görev</Text>
            <View style={styles.moduleLinkRow}>
              <Text style={[styles.moduleLinkText, { color: COLORS.ocean }]}>Grafikleri Gör</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.ocean} />
            </View>
          </TouchableOpacity>
        </View>

        {/* 1. STEAMWORKS PARTNER WEB API ENTEGRASYONU */}
        <Text style={styles.sectionTitle}>Steamworks Partner API</Text>
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="key-outline" size={16} color={COLORS.accent} style={{ marginRight: 6 }} />
              <Text style={styles.cardTitle}>Partner Web API Key</Text>
            </View>
            <View
              style={[
                styles.apiBadge,
                { backgroundColor: isApiKeyConfigured ? COLORS.accentSoft : 'rgba(255,255,255,0.06)' },
              ]}
            >
              <View
                style={[
                  styles.apiBadgeDot,
                  { backgroundColor: isApiKeyConfigured ? COLORS.accent : COLORS.textMuted },
                ]}
              />
              <Text
                style={[
                  styles.apiBadgeText,
                  { color: isApiKeyConfigured ? COLORS.accent : COLORS.textMuted },
                ]}
              >
                {isApiKeyConfigured ? 'BAĞLI (CANLI)' : 'GEREKLİ'}
              </Text>
            </View>
          </View>

          <Text style={styles.apiDesc}>
            Şirket / geliştirici Partner kimliğinizi doğrulamak ve yalnızca size ait oyunların gizli Wishlist, lisans ve satış verilerini Valve&apos;dan çekmek için Finansal API Grubu anahtarınızı girin:
          </Text>

          {partnerIdentity && (
            <View style={styles.partnerInfoPill}>
              <Ionicons name="business-outline" size={14} color={COLORS.success} />
              <Text style={styles.partnerInfoText}>
                Doğrulanan Partner: {partnerIdentity.partnerName} (ID: {partnerIdentity.partnerId})
              </Text>
            </View>
          )}

          <View style={styles.keyInputRow}>
            <TextInput
              style={styles.keyInput}
              placeholder="32 karakterlik Partner Web API Key"
              placeholderTextColor={COLORS.textMuted}
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowKey(!showKey)}>
              <Ionicons
                name={showKey ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>

          {testResult && (
            <View
              style={[
                styles.testFeedbackBox,
                { backgroundColor: testResult.success ? COLORS.accentSoft : 'rgba(235, 87, 87, 0.1)' },
              ]}
            >
              <Ionicons
                name={testResult.success ? 'checkmark-circle' : 'alert-circle'}
                size={14}
                color={testResult.success ? COLORS.accent : COLORS.danger}
              />
              <Text
                style={[
                  styles.testFeedbackText,
                  { color: testResult.success ? COLORS.accent : COLORS.danger },
                ]}
              >
                {testResult.message}
              </Text>
            </View>
          )}

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.helpToggleBtn}
              onPress={() => setShowHelp(!showHelp)}
            >
              <Ionicons name="help-circle-outline" size={14} color={COLORS.ocean} />
              <Text style={styles.helpToggleText}>Anahtar Nereden Alınır?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveKeyBtn}
              onPress={handleTestAndSaveKey}
              disabled={testingKey}
            >
              {testingKey ? (
                <ActivityIndicator size="small" color={COLORS.bgDark} />
              ) : (
                <>
                  <Ionicons name="checkmark" size={15} color={COLORS.bgDark} />
                  <Text style={styles.saveKeyBtnText}>Test Et & Bağla</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {showHelp && (
            <View style={styles.helpBox}>
              <Text style={styles.helpTitle}>Steamworks API Key Alma Adımları:</Text>
              <Text style={styles.helpStep}>1. partner.steamgames.com adresine giriş yapın.</Text>
              <Text style={styles.helpStep}>2. &quot;Users &amp; Permissions&quot; ➔ &quot;Manage Web API Keys&quot; menüsünü açın.</Text>
              <Text style={styles.helpStep}>3. Stüdyonuz için oluşturulmuş 32 haneli anahtarı kopyalayıp buraya yapıştırın.</Text>
              <Text style={styles.helpNote}>* Bu anahtar cihazınızda güvenle saklanır ve sadece Valve sunucularına veri sorgusu için kullanılır.</Text>
            </View>
          )}
        </View>

        {/* Canlı Bildirim & Senkron */}
        <Text style={styles.sectionTitle}>Bildirim & Senkron</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Kritik CCU & Çökme Alarmları</Text>
              <Text style={styles.switchSub}>Anormal düşüşlerde anlık bildirim</Text>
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
              <Text style={styles.switchLabel}>Google Drive Canlı Senkronu</Text>
              <Text style={styles.switchSub}>Telemetri maçlarını arka planda tara</Text>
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
          <Text style={styles.footerText}>Steam DevApp • v1.0.0</Text>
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
  },
  devCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
  },
  avatarWrap: {
    position: 'relative',
  },
  steamAvatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  onlineDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.bgCard,
  },
  devName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  devSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  devMeta: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  profileActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgCardSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(235, 87, 87, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(235, 87, 87, 0.3)',
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 18,
  },
  logoutBtnText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  moduleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  moduleCard: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  moduleIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  moduleTitle: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  moduleSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
    marginBottom: 10,
  },
  moduleLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moduleLinkText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 6,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 16,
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
    fontWeight: '700',
  },
  apiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  apiBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  apiBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  apiDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },
  partnerInfoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    marginBottom: 10,
  },
  partnerInfoText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  keyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgDark,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  keyInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 12,
    paddingVertical: 10,
    fontFamily: 'monospace',
  },
  eyeBtn: {
    padding: 6,
  },
  testFeedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  testFeedbackText: {
    fontSize: 11,
    marginLeft: 6,
    flex: 1,
    fontWeight: '500',
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  helpToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  helpToggleText: {
    color: COLORS.ocean,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  saveKeyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveKeyBtnText: {
    color: COLORS.bgDark,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  helpBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  helpTitle: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  helpStep: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 3,
  },
  helpNote: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 6,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderSubtle,
    marginVertical: 12,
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
    paddingVertical: 14,
  },
  footerText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
});
