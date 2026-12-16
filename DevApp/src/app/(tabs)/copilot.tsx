// src/app/(tabs)/copilot.tsx
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import AnalyticsChartCard from '../../components/AnalyticsCharts';
import CopilotVisualCard from '../../components/CopilotVisualCard';
import {
  ChatMessage,
  sendCopilotQuery,
  getCopilotServerUrl,
  setCopilotServerUrl,
  checkCopilotHealth,
  syncCopilotCloud,
  resetCopilotMemory,
} from '../../services/copilotService';
import { CopilotHealthStatus } from '../../types/models';
import { useGame } from '../../context/GameContext';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'copilot',
    text: `Selam Geliştirici! AI Balance & Telemetry Copilot devrede.\n\nSunucuya bağlanarak canlı maç telemetrisini, Steamworks metriklerini ve oyun dengesini etkileşimli sütun grafikleri ve tablolarla sunabiliyorum.`,
    timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    badge: 'AI Copilot',
  },
];

const SUGGESTIONS = [
  'Kazanma oranları grafiği',
  '4/5 batarya takılan kaç maç var',
  'Ölüm bölgelerini tablo olarak göster',
  'Hunter yakalama sayısı',
  'Oyun dengesini nasıl düzeltelim?',
  'Wishlist durumumuz nasıl?',
];

export default function CopilotScreen() {
  const { steamMetrics: metrics, telemetryStats: telemetry } = useGame();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Canlı AI Sunucu Bağlantı Durumu
  const [serverUrl, setServerUrl] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [health, setHealth] = useState<CopilotHealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expandedMetaId, setExpandedMetaId] = useState<string | null>(null);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardOpen(true);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardOpen(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const refreshHealth = useCallback(async (urlToCheck?: string) => {
    setCheckingHealth(true);
    const activeUrl = urlToCheck || (await getCopilotServerUrl());
    setServerUrl(activeUrl);
    setUrlDraft(activeUrl);
    const status = await checkCopilotHealth(activeUrl);
    setHealth(status);
    setCheckingHealth(false);
    return status;
  }, []);

  useEffect(() => {
    let active = true;
    const initHealth = async () => {
      const activeUrl = await getCopilotServerUrl();
      if (!active) return;
      setServerUrl(activeUrl);
      setUrlDraft(activeUrl);
      const status = await checkCopilotHealth(activeUrl);
      if (!active) return;
      setHealth(status);
    };
    void initHealth();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveServerUrl = useCallback(async () => {
    const saved = await setCopilotServerUrl(urlDraft);
    await refreshHealth(saved);
  }, [urlDraft, refreshHealth]);

  const handleCloudSync = useCallback(async () => {
    setSyncingCloud(true);
    const res = await syncCopilotCloud(serverUrl);
    setSyncingCloud(false);
    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      {
        id: `sync-${Date.now()}`,
        sender: 'copilot',
        text: res.message,
        timestamp: timeStr,
        badge: res.ok ? 'Drive Senkronize' : 'Bağlantı Uyarısı',
        isLiveAI: res.ok,
      },
    ]);
    if (res.ok) {
      await refreshHealth(serverUrl);
    }
    setSettingsOpen(false);
  }, [serverUrl, refreshHealth]);

  const handleResetChat = useCallback(async () => {
    await resetCopilotMemory(serverUrl);
    setMessages(INITIAL_MESSAGES);
    setExpandedMetaId(null);
    setSettingsOpen(false);
  }, [serverUrl]);

  const sendMessage = useCallback(
    async (textToSend?: string) => {
      const text = textToSend ?? inputText;
      if (!text.trim() || isTyping) return;

      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        sender: 'user',
        text: text.trim(),
        timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputText('');
      setIsTyping(true);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 60);

      const response = await sendCopilotQuery(
        text.trim(),
        metrics || undefined,
        telemetry || undefined,
        serverUrl || undefined
      );

      setMessages((prev) => [...prev, response]);
      setIsTyping(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 90);
    },
    [inputText, isTyping, metrics, telemetry, serverUrl]
  );

  const renderMessage = useCallback(
    ({ item: msg }: { item: ChatMessage }) => {
      const isCopilot = msg.sender === 'copilot';
      const hasRichVisual = Boolean(msg.visual || msg.chart);
      const isMetaExpanded = expandedMetaId === msg.id;

      return (
        <View
          style={[
            styles.messageRow,
            isCopilot ? styles.rowLeft : styles.rowRight,
          ]}
        >
          {isCopilot && (
            <View style={styles.avatar}>
              <Ionicons name="sparkles" size={13} color={COLORS.accent} />
            </View>
          )}

          <View
            style={[
              styles.bubble,
              isCopilot ? styles.bubbleCopilot : styles.bubbleUser,
              hasRichVisual && { width: '86%' },
            ]}
          >
            {isCopilot && (!!msg.badge || !!msg.meta) && (
              <View style={styles.badgeRow}>
                {!!msg.badge && (
                  <View
                    style={[
                      styles.msgBadge,
                      msg.isLiveAI && { backgroundColor: COLORS.successSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.msgBadgeText,
                        msg.isLiveAI && { color: COLORS.success },
                      ]}
                    >
                      {msg.badge}
                    </Text>
                  </View>
                )}

                {!!msg.meta?.intent && (
                  <TouchableOpacity
                    style={styles.xaiPill}
                    onPress={() => setExpandedMetaId(isMetaExpanded ? null : msg.id)}
                  >
                    <Ionicons name="hardware-chip-outline" size={10} color={COLORS.ocean} />
                    <Text style={styles.xaiPillText}>XAI</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <Text
              style={[
                styles.messageText,
                isCopilot ? { color: COLORS.textPrimary } : { color: '#FFFFFF' },
              ]}
            >
              {msg.text}
            </Text>

            {/* Canlı AI Sunucusundan Gelen Sütun Grafiği / Tablo / KPI Kartları */}
            {isCopilot && msg.visual && <CopilotVisualCard visual={msg.visual} />}

            {/* Yerel Steamworks / Yedek Grafik Bileşeni */}
            {isCopilot && !msg.visual && msg.chart && (
              <AnalyticsChartCard spec={msg.chart} compact />
            )}

            {/* Açıklanabilir Yapay Zekâ (XAI) Paneli — NLU, Slotlar, RAG ve Motor Bilgisi */}
            {isCopilot && isMetaExpanded && msg.meta && (
              <View style={styles.xaiBox}>
                <Text style={styles.xaiLine}>
                  <Text style={styles.xaiKey}>Niyet: </Text>
                  {msg.meta.intent}
                  {msg.meta.confidence !== undefined
                    ? ` (%${Math.round(msg.meta.confidence * 100)})`
                    : ''}
                </Text>
                {msg.meta.entities && Object.keys(msg.meta.entities).length > 0 && (
                  <Text style={styles.xaiLine}>
                    <Text style={styles.xaiKey}>Slotlar: </Text>
                    {Object.entries(msg.meta.entities)
                      .map(([k, vals]) => `${k}=[${vals.join(', ')}]`)
                      .join(' • ')}
                  </Text>
                )}
                {!!msg.meta.engine && (
                  <Text style={styles.xaiLine}>
                    <Text style={styles.xaiKey}>Motor: </Text>
                    {msg.meta.engine}
                  </Text>
                )}
              </View>
            )}

            <Text style={styles.msgTime}>{msg.timestamp}</Text>
          </View>
        </View>
      );
    },
    [expandedMetaId]
  );

  const isOnline = Boolean(health?.status === 'ok');

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <HeaderBar />

      {/* Üst Bağlantı Durumu ve Sunucu Ayarları Barı */}
      <View style={styles.subHeaderBar}>
        <TouchableOpacity
          style={styles.statusGroup}
          onPress={() => setSettingsOpen(true)}
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: isOnline ? COLORS.success : COLORS.warning },
            ]}
          />
          <Text style={styles.subHeaderText} numberOfLines={1}>
            {checkingHealth
              ? 'AI Sunucu kontrol ediliyor...'
              : isOnline
              ? `Canlı AI • ${health?.llm_model || 'Telemetri'} (${health?.total_matches ?? 0} Maç)`
              : 'Çevrimdışı Yedek Mod • Sunucu Ayarla'}
          </Text>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TouchableOpacity
            style={styles.iconPill}
            onPress={() => setSettingsOpen(true)}
          >
            <Ionicons name="server-outline" size={13} color={COLORS.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.analyticsLinkPill}
            onPress={() => router.push('/analytics')}
          >
            <Ionicons name="bar-chart-outline" size={12} color={COLORS.ocean} />
            <Text style={styles.analyticsLinkText}>Grafikler</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        style={styles.chatList}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={styles.scrollContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListFooterComponent={
          isTyping ? (
            <View style={[styles.messageRow, styles.rowLeft]}>
              <View style={styles.avatar}>
                <Ionicons name="sparkles" size={13} color={COLORS.accent} />
              </View>
              <View style={[styles.bubble, styles.bubbleCopilot, { paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                  {isOnline ? 'Yerel AI analiz ediyor...' : 'Copilot analiz ediyor...'}
                </Text>
              </View>
            </View>
          ) : undefined
        }
      />

      {/* Hızlı Öneri Çipleri (klavye kapalıyken gösterilir) */}
      {!isKeyboardOpen && (
        <View style={styles.suggestionsContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.suggestionsRow}
          >
            {SUGGESTIONS.map((sug, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.suggestionChip}
                onPress={() => void sendMessage(sug)}
              >
                <Text style={styles.suggestionText}>{sug}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Giriş Çubuğu */}
      <View style={styles.inputArea}>
        <TextInput
          style={styles.textInput}
          placeholder="Soru sor, tablo veya sütun grafiği iste..."
          placeholderTextColor={COLORS.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onFocus={() => setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 120)}
          multiline
          maxLength={1000}
          textAlignVertical="center"
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || isTyping) && { opacity: 0.4 }]}
          disabled={!inputText.trim() || isTyping}
          onPress={() => void sendMessage()}
        >
          <Ionicons name="arrow-up" size={18} color={COLORS.bgDark} />
        </TouchableOpacity>
      </View>

      {/* Yerel AI Sunucu Ayarları Modalı */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior="padding">
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Yerel AI Copilot Sunucusu</Text>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}>
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalHint}>
              Bilgisayarında &quot;py api_server.py&quot; çalıştırıp ekranda yazan yerel Wi-Fi
              adresini buraya gir (aynı ağda olmalısınız):
            </Text>

            <TextInput
              style={styles.modalInput}
              value={urlDraft}
              onChangeText={setUrlDraft}
              placeholder="http://192.168.1.50:8000"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalStatusBox}>
              <Text style={styles.modalStatusText}>
                Durum:{' '}
                <Text style={{ color: isOnline ? COLORS.success : COLORS.warning, fontWeight: '700' }}>
                  {isOnline ? 'Bağlı' : 'Bağlantı Yok'}
                </Text>
              </Text>
              {isOnline && health && (
                <>
                  <Text style={styles.modalStatusText}>
                    Aktif Model: <Text style={{ color: COLORS.textPrimary }}>{health.llm_model || 'Yalnızca Telemetri Aracı'}</Text>
                  </Text>
                  <Text style={styles.modalStatusText}>
                    Canlı Veri: <Text style={{ color: COLORS.textPrimary }}>{health.total_matches} benzersiz maç ({health.total_raw_files} dosya)</Text>
                  </Text>
                </>
              )}
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.accent }]}
                onPress={() => void handleSaveServerUrl()}
              >
                <Text style={[styles.modalBtnText, { color: COLORS.bgDark }]}>Kaydet & Test Et</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.modalBtnRow, { marginTop: 8 }]}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.primary, flex: 1 }]}
                onPress={() => void handleCloudSync()}
                disabled={syncingCloud}
              >
                <Text style={styles.modalBtnText}>
                  {syncingCloud ? 'Taranıyor...' : 'Drive Güncelle'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.dangerSoft, flex: 1 }]}
                onPress={() => void handleResetChat()}
              >
                <Text style={[styles.modalBtnText, { color: COLORS.danger }]}>Hafızayı Sıfırla</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  subHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgCard,
    gap: 8,
  },
  statusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subHeaderText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  iconPill: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  analyticsLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.oceanSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  analyticsLinkText: {
    color: COLORS.ocean,
    fontSize: 10.5,
    fontWeight: '700',
  },
  chatList: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 20,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  rowLeft: {
    justifyContent: 'flex-start',
  },
  rowRight: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  bubble: {
    maxWidth: '86%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  bubbleCopilot: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  msgBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  msgBadgeText: {
    color: COLORS.accent,
    fontSize: 9.5,
    fontWeight: '700',
  },
  xaiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.oceanSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  xaiPillText: {
    color: COLORS.ocean,
    fontSize: 9,
    fontWeight: '700',
  },
  xaiBox: {
    marginTop: 8,
    backgroundColor: COLORS.bgDark,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 3,
  },
  xaiLine: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },
  xaiKey: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
  },
  msgTime: {
    color: COLORS.textMuted,
    fontSize: 9,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  suggestionsContainer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgDark,
    paddingVertical: 8,
  },
  suggestionsRow: {
    paddingHorizontal: 14,
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  suggestionText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.bgDark,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  textInput: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 40,
    maxHeight: 110,
    color: COLORS.textPrimary,
    fontSize: 13,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginRight: 8,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 20, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  modalHint: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 10,
  },
  modalInput: {
    backgroundColor: COLORS.bgDark,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginBottom: 12,
  },
  modalStatusBox: {
    backgroundColor: COLORS.bgCardSubtle,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  modalStatusText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
