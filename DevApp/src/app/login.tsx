// src/app/login.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { WebView, WebViewNavigation } from 'react-native-webview';
import { COLORS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import {
  buildSteamOpenIdUrl,
  isAllowedSteamAuthUrl,
  STEAM_OPENID_REALM,
  STEAM_OPENID_RETURN_TO,
} from '../services/steamAuthService';

export default function SteamLoginScreen() {
  const insets = useSafeAreaInsets();
  const { completeSteamOpenIdAuth } = useAuth();
  const { steamworksApiKey } = useGame();

  const [rememberMe, setRememberMe] = useState(true);
  const [webViewVisible, setWebViewVisible] = useState(false);
  const [webViewLoading, setWebViewLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [steamAuthUrl, setSteamAuthUrl] = useState<string>(() =>
    buildSteamOpenIdUrl(STEAM_OPENID_RETURN_TO, STEAM_OPENID_REALM)
  );

  const callbackHandledRef = useRef(false);

  const processOpenIdCallback = useCallback(
    async (callbackUrl: string) => {
      if (callbackHandledRef.current) return;
      callbackHandledRef.current = true;

      setWebViewVisible(false);
      setVerifying(true);
      setErrorMsg(null);

      try {
        const expectedReturnTo =
          Platform.OS === 'web' && typeof window !== 'undefined'
            ? `${window.location.origin}/login`
            : STEAM_OPENID_RETURN_TO;

        const res = await completeSteamOpenIdAuth(callbackUrl, {
          apiKey: steamworksApiKey,
          rememberMe,
          expectedReturnTo,
        });

        if (res.success) {
          router.replace('/(tabs)');
        } else {
          callbackHandledRef.current = false;
          setErrorMsg(res.error || 'Steam doğrulaması tamamlanamadı.');
        }
      } catch {
        callbackHandledRef.current = false;
        setErrorMsg('Steam doğrulama sırasında beklenmeyen bir hata oluştu.');
      } finally {
        setVerifying(false);
      }
    },
    [completeSteamOpenIdAuth, steamworksApiKey, rememberMe]
  );

  // Web ortamında Steam OpenID dönüşünü otomatik yakala
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!window.location.search.includes('openid.mode=')) return;

    const currentUrl = window.location.href;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        processOpenIdCallback(currentUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [processOpenIdCallback]);

  const handleOpenSteamSignIn = () => {
    setErrorMsg(null);
    callbackHandledRef.current = false;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const realm = `${window.location.origin}/`;
      const returnTo = `${window.location.origin}/login`;
      window.location.href = buildSteamOpenIdUrl(returnTo, realm);
      return;
    }

    // Native (Android / iOS): Resmi Steam OpenID 2.0 giriş penceresini temiz oturumla aç
    setSteamAuthUrl(buildSteamOpenIdUrl(STEAM_OPENID_RETURN_TO, STEAM_OPENID_REALM));
    setWebViewLoading(true);
    setWebViewVisible(true);
  };

  const handleShouldStartLoad = (request: { url: string }) => {
    if (request.url.startsWith(STEAM_OPENID_RETURN_TO)) {
      processOpenIdCallback(request.url);
      return false;
    }
    // Yalnızca resmi Steam / Valve HTTPS alan adlarına izin ver
    return isAllowedSteamAuthUrl(request.url);
  };

  const handleNavStateChange = (navState: WebViewNavigation) => {
    if (navState.url && navState.url.startsWith(STEAM_OPENID_RETURN_TO)) {
      processOpenIdCallback(navState.url);
    }
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: Math.max(20, insets.top + 16), paddingBottom: Math.max(24, insets.bottom + 16) },
      ]}
    >
      {/* Üst Marka Alanı */}
      <View style={styles.brandSection}>
        <View style={styles.logoBadge}>
          <Ionicons name="logo-steam" size={38} color={COLORS.accent} />
        </View>
        <Text style={styles.brandTitle}>Steam DevApp</Text>
        <Text style={styles.brandSubtitle}>Steamworks Geliştirici & Telemetri Paneli</Text>
      </View>

      {/* Resmi Steam OpenID 2.0 Giriş Kartı */}
      <View style={styles.card}>
        <View style={styles.securityBadge}>
          <Ionicons name="shield-checkmark" size={14} color={COLORS.accent} />
          <Text style={styles.securityBadgeText}>Resmi Steam OpenID 2.0 + Steam Guard</Text>
        </View>

        <Text style={styles.cardTitle}>Steam Hesabınızla Giriş Yapın</Text>
        <Text style={styles.cardDesc}>
          Panele erişmek için Steam kullanıcı adınız, şifreniz ve Steam Guard onayınızla Valve üzerinden oturum açın. Şifreniz bu uygulama ile paylaşılmaz; kimliğiniz doğrudan Valve tarafından imzalanarak doğrulanır.
        </Text>

        {/* Adım Özeti */}
        <View style={styles.stepsBox}>
          <View style={styles.stepRow}>
            <Ionicons name="lock-closed-outline" size={15} color={COLORS.accent} />
            <Text style={styles.stepText}>Steam kullanıcı adı & şifre ile Valve oturumu açılır</Text>
          </View>
          <View style={styles.stepRow}>
            <Ionicons name="phone-portrait-outline" size={15} color={COLORS.accent} />
            <Text style={styles.stepText}>Steam Guard mobil onayı veya doğrulama kodu istenir</Text>
          </View>
          <View style={styles.stepRow}>
            <Ionicons name="checkmark-done-outline" size={15} color={COLORS.success} />
            <Text style={styles.stepText}>Valve OpenID imzası doğrulanır ve geliştirici paneli açılır</Text>
          </View>
        </View>

        {/* Oturumu Açık Tut */}
        <View style={styles.rememberRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rememberLabel}>Oturumu Açık Tut</Text>
            <Text style={styles.rememberSub}>Çıkış yapmadığınız sürece tekrar giriş istenmez</Text>
          </View>
          <Switch
            value={rememberMe}
            onValueChange={setRememberMe}
            trackColor={{ false: COLORS.bgDark, true: COLORS.primary }}
            thumbColor={rememberMe ? COLORS.accent : COLORS.textMuted}
          />
        </View>

        {errorMsg && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {/* Ana Steam Giriş Butonu */}
        <TouchableOpacity
          style={[styles.steamBtn, verifying && { opacity: 0.7 }]}
          activeOpacity={0.85}
          onPress={handleOpenSteamSignIn}
          disabled={verifying}
        >
          {verifying ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.steamBtnText}>Valve İmzası Doğrulanıyor...</Text>
            </>
          ) : (
            <>
              <Ionicons name="logo-steam" size={22} color="#FFFFFF" />
              <Text style={styles.steamBtnText}>Steam ile Giriş Yap</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.footerNote}>
        Kimlik doğrulama yalnızca resmi steamcommunity.com/openid uç noktası üzerinden yapılır.
      </Text>

      {/* Resmi Steam Giriş WebView Modalı (Android / iOS) */}
      <Modal
        visible={webViewVisible}
        animationType="slide"
        onRequestClose={() => setWebViewVisible(false)}
      >
        <View style={[styles.webModalContainer, { paddingTop: insets.top }]}>
          <View style={styles.webTopBar}>
            <TouchableOpacity
              style={styles.webCloseBtn}
              onPress={() => setWebViewVisible(false)}
            >
              <Ionicons name="close" size={20} color="#c7d5e0" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Ionicons name="lock-closed" size={12} color={COLORS.accent} />
                <Text style={styles.webTitle}>Steam ile Giriş Yap</Text>
              </View>
              <Text style={styles.webUrl} numberOfLines={1}>
                https://steamcommunity.com/openid/login
              </Text>
            </View>
          </View>

          <View style={{ flex: 1 }}>
            <WebView
              source={{ uri: steamAuthUrl }}
              originWhitelist={['https://*']}
              incognito
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              sharedCookiesEnabled={false}
              allowFileAccess={false}
              allowUniversalAccessFromFileURLs={false}
              mixedContentMode="never"
              onShouldStartLoadWithRequest={handleShouldStartLoad}
              onNavigationStateChange={handleNavStateChange}
              onLoadStart={() => setWebViewLoading(true)}
              onLoadEnd={() => setWebViewLoading(false)}
              onError={(syntheticEvent) => {
                const failingUrl = syntheticEvent.nativeEvent?.url || '';
                if (
                  callbackHandledRef.current ||
                  failingUrl.startsWith(STEAM_OPENID_RETURN_TO)
                ) {
                  return;
                }
                setWebViewLoading(false);
              }}
              style={{ flex: 1, backgroundColor: COLORS.bgDark }}
            />

            {webViewLoading && (
              <View style={styles.webLoadingOverlay}>
                <ActivityIndicator size="large" color={COLORS.accent} />
                <Text style={styles.webLoadingText}>Steam giriş sayfası yükleniyor...</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  brandSection: {
    alignItems: 'center',
    marginTop: 22,
  },
  logoBadge: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandTitle: {
    color: COLORS.textPrimary,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  brandSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginBottom: 14,
  },
  securityBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  cardDesc: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 16,
  },
  stepsBox: {
    backgroundColor: COLORS.bgDark,
    borderRadius: 12,
    padding: 12,
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    flex: 1,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  rememberLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  rememberSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(235, 87, 87, 0.12)',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(235, 87, 87, 0.35)',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
  steamBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 18,
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  steamBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  footerNote: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    textAlign: 'center',
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  webModalContainer: {
    flex: 1,
    backgroundColor: '#171a21',
  },
  webTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#171a21',
    borderBottomWidth: 1,
    borderBottomColor: '#2a475e',
    gap: 10,
  },
  webCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#2a475e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  webTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  webUrl: {
    color: '#8f98a0',
    fontSize: 10.5,
    marginTop: 1,
  },
  webLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(23, 26, 33, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  webLoadingText: {
    color: '#c7d5e0',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
