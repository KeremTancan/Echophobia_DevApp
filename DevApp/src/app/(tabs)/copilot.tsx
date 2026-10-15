import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import HeaderBar from '../../components/HeaderBar';
import { ChatMessage, generateCopilotResponse } from '../../services/copilotService';
import { fetchSteamMetrics, SteamMetrics } from '../../services/steamService';
import { useGame } from '../../context/GameContext';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'copilot',
    text: `Selam Geliştirici! **AI Balance & Telemetry Copilot** devrede.\n\nOyun içi telemetri oturumlarını, rol dengesini ve Steamworks verilerini canlı analiz ediyorum. Merak ettiğiniz soruları yazabilir veya alttaki hızlı etiketleri kullanabilirsiniz.`,
    timestamp: '10:30',
  },
];

const SUGGESTIONS = [
  'Wishlist durumumuz nasıl?',
  'Hunter kazanma oranı kaç?',
  'Steam satış ve gelir özeti',
  'Construction haritası dengeli mi?',
];

export default function CopilotScreen() {
  const { activeGame, steamworksApiKey } = useGame();
  const [metrics, setMetrics] = useState<SteamMetrics | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    fetchSteamMetrics(activeGame, steamworksApiKey).then(setMetrics).catch(() => {});
  }, [activeGame.id, activeGame.steamAppId, steamworksApiKey]);

  const sendMessage = (textToSend?: string) => {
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
      const response = generateCopilotResponse(text, metrics || undefined);
      setMessages((prev) => [...prev, response]);
      setIsTyping(false);
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 500);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar />

      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg) => {
          const isCopilot = msg.sender === 'copilot';
          return (
            <View
              key={msg.id}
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
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    isCopilot ? { color: COLORS.textPrimary } : { color: '#FFFFFF' },
                  ]}
                >
                  {msg.text}
                </Text>
                <Text style={styles.msgTime}>{msg.timestamp}</Text>
              </View>
            </View>
          );
        })}

        {isTyping && (
          <View style={[styles.messageRow, styles.rowLeft]}>
            <View style={styles.avatar}>
              <Ionicons name="sparkles" size={13} color={COLORS.accent} />
            </View>
            <View style={[styles.bubble, styles.bubbleCopilot, { paddingVertical: 10 }]}>
              <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                Copilot inceliyor...
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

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
          placeholder="Copilot'a bir soru sorun..."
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
    maxWidth: '82%',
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
