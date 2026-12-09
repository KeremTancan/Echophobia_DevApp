// src/app/(tabs)/copilot.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import AnalyticsChartCard from '../../components/AnalyticsCharts';
import { ChatMessage, generateCopilotResponse } from '../../services/copilotService';
import { fetchSteamMetrics, SteamMetrics } from '../../services/steamService';
import { fetchLiveGameTelemetry, GameTelemetryStats } from '../../services/telemetryService';
import { useGame } from '../../context/GameContext';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'copilot',
    text: `Selam Geliştirici! **AI Balance & Telemetry Copilot** devrede.\n\nOyun içi telemetri oturumlarını, rol dengesini ve Steamworks verilerini canlı analiz ediyor, gerektiğinde sohbet içinde anlık grafik üretebiliyorum. Aşağıdaki hızlı etiketleri deneyebilirsin.`,
    timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
  },
];

const SUGGESTIONS = [
  'Wishlist durumumuz nasıl?',
  'Hunter kazanma oranı grafiği',
  'Harita bazlı maç dağılımı',
  'Anlık CCU durumu',
];

export default function CopilotScreen() {
  const { activeGame, steamworksApiKey } = useGame();
  const [metrics, setMetrics] = useState<SteamMetrics | null>(null);
  const [telemetry, setTelemetry] = useState<GameTelemetryStats | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    fetchSteamMetrics(activeGame, steamworksApiKey).then(setMetrics).catch(() => {});
    fetchLiveGameTelemetry().then(setTelemetry).catch(() => {});
  }, [activeGame, steamworksApiKey]);

  const sendMessage = useCallback(
    (textToSend?: string) => {
      const text = textToSend || inputText;
      if (!text.trim()) return;

      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        sender: 'user',
        text: text.trim(),
        timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputText('');
      setIsTyping(true);

      setTimeout(() => {
        const response = generateCopilotResponse(
          text,
          metrics || undefined,
          telemetry || undefined
        );
        setMessages((prev) => [...prev, response]);
        setIsTyping(false);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
      }, 420);
    },
    [inputText, metrics, telemetry]
  );

  const renderMessage = useCallback(({ item: msg }: { item: ChatMessage }) => {
    const isCopilot = msg.sender === 'copilot';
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
            msg.chart && { width: '84%' },
          ]}
        >
          {isCopilot && !!msg.badge && (
            <View style={styles.msgBadge}>
              <Text style={styles.msgBadgeText}>{msg.badge}</Text>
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

          {/* Anlık AI Grafik Bileşeni (Gelecek AI Copilot backend JSON şemasıyla uyumlu) */}
          {isCopilot && msg.chart && <AnalyticsChartCard spec={msg.chart} compact />}

          <Text style={styles.msgTime}>{msg.timestamp}</Text>
        </View>
      </View>
    );
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar />

      {/* Üst Analiz Grafik Merkezi Kısayolu */}
      <View style={styles.subHeaderBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="sparkles" size={13} color={COLORS.accent} />
          <Text style={styles.subHeaderText}>Canlı Grafik & Analiz Destekli Sohbet</Text>
        </View>
        <TouchableOpacity
          style={styles.analyticsLinkPill}
          onPress={() => router.push('/analytics')}
        >
          <Ionicons name="bar-chart-outline" size={12} color={COLORS.ocean} />
          <Text style={styles.analyticsLinkText}>Tüm Grafikler</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListFooterComponent={
          isTyping ? (
            <View style={[styles.messageRow, styles.rowLeft]}>
              <View style={styles.avatar}>
                <Ionicons name="sparkles" size={13} color={COLORS.accent} />
              </View>
              <View style={[styles.bubble, styles.bubbleCopilot, { paddingVertical: 10 }]}>
                <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                  Copilot analiz ediyor...
                </Text>
              </View>
            </View>
          ) : undefined
        }
      />

      {/* Hızlı Öneri Çipleri */}
      <View style={styles.suggestionsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsRow}>
          {SUGGESTIONS.map((sug, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.suggestionChip}
              onPress={() => sendMessage(sug)}
            >
              <Text style={styles.suggestionText}>{sug}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Giriş Çubuğu */}
      <View style={styles.inputArea}>
        <TextInput
          style={styles.textInput}
          placeholder="Copilot'a bir soru veya grafik isteği yazın..."
          placeholderTextColor={COLORS.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => sendMessage()}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.sendButton, !inputText.trim() && { opacity: 0.4 }]}
          disabled={!inputText.trim()}
          onPress={() => sendMessage()}
        >
          <Ionicons name="arrow-up" size={18} color="#051419" />
        </TouchableOpacity>
      </View>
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgCard,
  },
  subHeaderText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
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
  scrollContent: {
    paddingHorizontal: 16,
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
    maxWidth: '84%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
  msgBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 6,
  },
  msgBadgeText: {
    color: COLORS.accent,
    fontSize: 9.5,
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
    paddingHorizontal: 16,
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
    alignItems: 'center',
    paddingHorizontal: 16,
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
});
