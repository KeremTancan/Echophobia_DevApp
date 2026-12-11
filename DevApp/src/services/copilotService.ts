// src/services/copilotService.ts
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY_STEAM_METRICS, SteamMetrics } from './steamService';
import { FALLBACK_TELEMETRY_STATS, GameTelemetryStats } from './telemetryService';
import {
  AnalyticsChartSpec,
  CopilotVisualPayload,
  CopilotMeta,
  CopilotHealthStatus,
} from '../types/models';
import { COLORS } from '../constants/theme';

const STORAGE_KEY_API_URL = '@devapp_copilot_api_url';
export const DEFAULT_COPILOT_API_URL =
  Platform.OS === 'web' ? 'http://127.0.0.1:8000' : 'http://192.168.208.150:8000';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  timestamp: string;
  badge?: string;
  chart?: AnalyticsChartSpec;
  visual?: CopilotVisualPayload | null;
  meta?: CopilotMeta;
  isLiveAI?: boolean;
  actions?: { label: string; actionId: string }[];
}

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_COPILOT_API_URL;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return DEFAULT_COPILOT_API_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_COPILOT_API_URL;
  }
}

export async function getCopilotServerUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_API_URL);
    return saved ? normalizeBaseUrl(saved) : DEFAULT_COPILOT_API_URL;
  } catch {
    return DEFAULT_COPILOT_API_URL;
  }
}

export async function setCopilotServerUrl(url: string): Promise<string> {
  const clean = normalizeBaseUrl(url);
  try {
    await AsyncStorage.setItem(STORAGE_KEY_API_URL, clean);
  } catch {
    // Depolama başarısız olsa bile temiz URL'yi döndür
  }
  return clean;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkCopilotHealth(
  customUrl?: string
): Promise<CopilotHealthStatus | null> {
  const base = customUrl ? normalizeBaseUrl(customUrl) : await getCopilotServerUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/health`, { method: 'GET' }, 4000);
    if (!res.ok) return null;
    return (await res.json()) as CopilotHealthStatus;
  } catch {
    return null;
  }
}

export async function syncCopilotCloud(
  customUrl?: string
): Promise<{ ok: boolean; message: string; total_matches?: number }> {
  const base = customUrl ? normalizeBaseUrl(customUrl) : await getCopilotServerUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/sync`, { method: 'POST' }, 25000);
    if (!res.ok) return { ok: false, message: 'Sunucu senkronizasyon hatası döndürdü.' };
    const data = await res.json();
    return {
      ok: true,
      message: data.message || 'Bulut verileri güncellendi.',
      total_matches: data.total_matches,
    };
  } catch {
    return { ok: false, message: 'Yapay zekâ sunucusuna ulaşılamadı.' };
  }
}

export async function resetCopilotMemory(customUrl?: string): Promise<boolean> {
  const base = customUrl ? normalizeBaseUrl(customUrl) : await getCopilotServerUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/reset`, { method: 'POST' }, 4000);
    return res.ok;
  } catch {
    return false;
  }
}

function isSteamOnlyQuery(q: string): boolean {
  return (
    q.includes('wishlist') ||
    q.includes('istek liste') ||
    q.includes('satış') ||
    q.includes('gelir') ||
    q.includes('revenue') ||
    q.includes('ccu') ||
    q.includes('anlık oyuncu')
  );
}

/**
 * Canlı Python AI Copilot Sunucusu (api_server.py) ile iletişim kurar.
 * - Steamworks soruları anında yerel Steam metrikleriyle cevaplanır.
 * - Oyun telemetrisi, batarya, ölüm bölgeleri, denge ve tasarım sohbeti
 *   POST /api/chat üzerinden PyTorch Transformer + Telemetri Aracı + RAG + Ollama'ya gider.
 * - Sunucu kapalıysa çökmeden yerel çevrimdışı yedek moda düşer.
 */
export async function sendCopilotQuery(
  query: string,
  currentMetrics?: SteamMetrics,
  currentTelemetry?: GameTelemetryStats,
  customUrl?: string
): Promise<ChatMessage> {
  const trimmed = query.trim();
  const qLower = trimmed.toLowerCase();
  const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  // 1. Steamworks özel sorgularını anında yerel Steam modülüyle yanıtla
  if (isSteamOnlyQuery(qLower)) {
    return generateCopilotResponse(trimmed, currentMetrics, currentTelemetry);
  }

  // 2. Canlı AI Copilot REST API'sine bağlan
  const base = customUrl ? normalizeBaseUrl(customUrl) : await getCopilotServerUrl();
  try {
    const res = await fetchWithTimeout(
      `${base}/api/chat`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      },
      75000
    );

    if (res.ok) {
      const data = await res.json();
      const meta: CopilotMeta | undefined = data.meta;
      const engineStr = meta?.engine || '';
      const shortBadge = engineStr.includes('Local LLM')
        ? 'Canlı AI • LLM + RAG'
        : engineStr.includes('Telemetry Tool')
        ? 'Canlı Telemetri Aracı'
        : 'AI Copilot';

      return {
        id: `ai-${Date.now()}`,
        sender: 'copilot',
        text: data.reply || 'Yanıt alınamadı.',
        timestamp: timeStr,
        badge: shortBadge,
        visual: (data.visual as CopilotVisualPayload) || null,
        meta,
        isLiveAI: true,
      };
    }
  } catch {
    // Sunucu erişilemezse yerel yedek moda düş
  }

  // 3. Çevrimdışı Yedek Mod
  const fallback = generateCopilotResponse(trimmed, currentMetrics, currentTelemetry);
  return {
    ...fallback,
    badge: `${fallback.badge || 'Copilot'} • Çevrimdışı`,
    isLiveAI: false,
  };
}

export function generateCopilotResponse(
  query: string,
  currentMetrics?: SteamMetrics,
  currentTelemetry?: GameTelemetryStats
): ChatMessage {
  const q = query.toLowerCase().trim();
  const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const metrics = currentMetrics || EMPTY_STEAM_METRICS;
  const stats = currentTelemetry || FALLBACK_TELEMETRY_STATS;

  // 1. Steam Wishlist
  if (q.includes('wishlist') || q.includes('istek') || q.includes('hedef') || q.includes('bölge') || q.includes('ülke')) {
    const wl = metrics.wishlist;
    const regionChart: AnalyticsChartSpec | undefined =
      metrics.regions.length > 0
        ? {
            type: 'horizontal_bar',
            title: 'Bölgesel Wishlist Dağılımı (İlk 5)',
            subtitle: `Toplam ${wl.total.toLocaleString()} wishlist`,
            items: metrics.regions.slice(0, 5).map((r) => ({
              label: r.country,
              value: r.sales,
              subtitle: `%${r.percent}`,
              color: COLORS.ocean,
            })),
          }
        : metrics.trendHistory.length > 0
        ? {
            type: 'bar',
            title: '7 Günlük Wishlist Trendi',
            items: metrics.trendHistory.map((h) => ({
              label: h.label,
              value: h.count,
              color: COLORS.accent,
            })),
          }
        : undefined;

    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `Steam Wishlist Durumu:\nŞu anda toplam ${wl.total.toLocaleString()} istek listeniz bulunuyor.\n\n• Son 24 saat: +${wl.dailyChange}\n• Bu hafta: +${wl.weeklyChange}\n• Tahmini dönüşüm oranı: %${wl.conversionRate}`,
      timestamp: timeStr,
      badge: 'Steam Insights',
      chart: regionChart,
    };
  }

  // 2. Steam Gelir & Satış
  if (q.includes('satış') || q.includes('gelir') || q.includes('revenue') || q.includes('para') || q.includes('kazanç')) {
    const sales = metrics.sales;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text:
        sales.unitsSold > 0
          ? `Finansal Performans & Satış:\n• Toplam Satış Adedi: ${sales.unitsSold.toLocaleString()} kopya\n• Brüt Gelir: $${sales.grossRevenueUSD.toLocaleString()}\n• Net Tahmini Hakediş: $${sales.netRevenueUSD.toLocaleString()}\n• İade Oranı: %${sales.refundRate}`
          : `Finansal Performans & Satış:\n• Oyun çıkış öncesi aşamasında olduğu için ticari satış henüz başlamamıştır.\n• Mevcut birikmiş istek listesi: ${metrics.wishlist.total.toLocaleString()}`,
      timestamp: timeStr,
      badge: 'Finance',
    };
  }

  // 3. Anlık Oyuncu (CCU)
  if (q.includes('ccu') || q.includes('anlık oyuncu') || q.includes('online')) {
    const ccu = metrics.ccu;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `Anlık Oyuncu (CCU) Analizi:\n• Şu an Oyunda: ${ccu.current} oyuncu\n• Son 24 Saat Zirvesi: ${ccu.peak24h} CCU\n• Tüm Zamanlar Zirvesi: ${ccu.allTimePeak} CCU`,
      timestamp: timeStr,
      badge: 'Live CCU',
      chart: {
        type: 'bar',
        title: 'Anlık ve Zirve CCU Karşılaştırması',
        items: [
          { label: 'Anlık', value: ccu.current, color: COLORS.accent },
          { label: '24s Pik', value: ccu.peak24h, color: COLORS.ocean },
          { label: 'Tüm Zmn', value: ccu.allTimePeak, color: COLORS.warning },
        ],
      },
    };
  }

  // 4. Hunter vs Runner Kazanma Oranı / Denge (Çevrimdışı Yedek)
  if (
    q.includes('hunter') ||
    q.includes('runner') ||
    q.includes('denge') ||
    q.includes('win rate') ||
    q.includes('oran') ||
    q.includes('grafik')
  ) {
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `Oyun Denge Analizi (${stats.totalMatches} Maç):\n• Hunter Kazanma Oranı: %${stats.hunterWinRate} (${stats.hunterWins} maç)\n• Runner Kazanma Oranı: %${stats.runnerWinRate} (${stats.runnerWins} maç)\n• Ortalama Karşılaşma Süresi: ${stats.avgDurationMinutes} dakika`,
      timestamp: timeStr,
      badge: 'Game Balance',
      chart: {
        type: 'comparison',
        title: 'Harita Bazlı Hunter vs Runner Dengesi',
        primaryLabel: 'Hunter Zaferi',
        secondaryLabel: 'Runner Kaçışı',
        items: stats.maps.map((m) => ({
          label: m.name,
          value: Math.round(m.hunterWinRate),
          secondaryValue: Math.max(0, 100 - Math.round(m.hunterWinRate)),
          subtitle: `${m.matches} maç`,
        })),
      },
    };
  }

  return {
    id: `msg-${Date.now()}`,
    sender: 'copilot',
    text: `Yerel AI Copilot sunucusu (api_server.py) şu an bağlı değil. Bilgisayarında "py api_server.py" çalıştırıp sağ üstteki ayar ikonundan sunucu IP'sini doğrulayabilirsin.\n\nÇevrimdışı olarak Steam Wishlist, CCU ve temel denge grafiklerini inceleyebilirsin.`,
    timestamp: timeStr,
    badge: 'AI Copilot',
  };
}
