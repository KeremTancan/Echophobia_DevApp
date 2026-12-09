// src/services/copilotService.ts
import { ECHOPHOBIA_STEAM_METRICS, SteamMetrics } from './steamService';
import { FALLBACK_TELEMETRY_STATS, GameTelemetryStats } from './telemetryService';
import { AnalyticsChartSpec } from '../types/models';
import { COLORS } from '../constants/theme';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  timestamp: string;
  badge?: string;
  chart?: AnalyticsChartSpec;
  actions?: { label: string; actionId: string }[];
}

export function generateCopilotResponse(
  query: string,
  currentMetrics?: SteamMetrics,
  currentTelemetry?: GameTelemetryStats
): ChatMessage {
  const q = query.toLowerCase().trim();
  const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const metrics = currentMetrics || ECHOPHOBIA_STEAM_METRICS;
  const stats = currentTelemetry || FALLBACK_TELEMETRY_STATS;

  // 1. Steam Wishlist + Anlık Trend / Ülke Grafiği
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
      text: `📊 **Steam Wishlist Durumu:**\nŞu anda toplam **${wl.total.toLocaleString()}** istek listeniz bulunuyor.\n\n• Son 24 saat: **+${wl.dailyChange}**\n• Bu hafta: **+${wl.weeklyChange}**\n• Tahmini dönüşüm oranı: **%${wl.conversionRate}**`,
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
          ? `💰 **Finansal Performans & Satış:**\n• Toplam Satış Adedi: **${sales.unitsSold.toLocaleString()} kopya**\n• Brüt Gelir: **$${sales.grossRevenueUSD.toLocaleString()}**\n• Net Tahmini Hakediş: **$${sales.netRevenueUSD.toLocaleString()}**\n• İade Oranı: **%${sales.refundRate}**`
          : `💰 **Finansal Performans & Satış:**\n• Oyun çıkış öncesi aşamasında olduğu için ticari satış henüz başlamamıştır.\n• Toplam Satış: **0 kopya** • Brüt & Net Gelir: **$0.00**\n• Mevcut birikmiş istek listesi: **${metrics.wishlist.total.toLocaleString()}**`,
      timestamp: timeStr,
      badge: 'Finance',
    };
  }

  // 3. Anlık Oyuncu (CCU)
  if (q.includes('ccu') || q.includes('oyuncu') || q.includes('anlık') || q.includes('online')) {
    const ccu = metrics.ccu;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `👥 **Anlık Oyuncu (CCU) Analizi:**\n• Şu an Oyunda: **${ccu.current} oyuncu**\n• Son 24 Saat Zirvesi: **${ccu.peak24h} CCU**\n• Tüm Zamanlar Zirvesi: **${ccu.allTimePeak} CCU**`,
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

  // 4. Hunter vs Runner Kazanma Oranı / Denge / Grafik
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
      text: `⚖️ **Oyun Denge Analizi (${stats.totalMatches} Maç):**\n• Hunter Kazanma Oranı: **%${stats.hunterWinRate}** (${stats.hunterWins} maç)\n• Runner Kazanma Oranı: **%${stats.runnerWinRate}** (${stats.runnerWins} maç)\n• Ortalama Karşılaşma Süresi: **${stats.avgDurationMinutes} dakika**`,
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

  // 5. Haritalar
  if (q.includes('harita') || q.includes('map') || q.includes('construction') || q.includes('lab')) {
    const mapLines = stats.maps
      .map((m, idx) => `${idx + 1}. **${m.name}** (${m.matches} Maç) — Hunter: **%${m.hunterWinRate}**`)
      .join('\n');

    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `🗺️ **Harita Bazlı Telemetri Özeti:**\n\n${mapLines}`,
      timestamp: timeStr,
      badge: 'Map Telemetry',
      chart: {
        type: 'horizontal_bar',
        title: 'Harita Başına Oynanan Maç Sayısı',
        items: stats.maps.map((m) => ({
          label: m.name,
          value: m.matches,
          subtitle: `Hunter %${m.hunterWinRate}`,
          color: m.hunterWinRate > 50 ? COLORS.accent : COLORS.ocean,
        })),
      },
    };
  }

  // Default / Genel Asistan
  return {
    id: `msg-${Date.now()}`,
    sender: 'copilot',
    text: `🤖 Echophobia Steam ve telemetri verilerini canlı takip ediyorum.\n\nAnlık grafikli analiz için şunları sorabilirsin:\n• *"Wishlist durumumuz nasıl?"*\n• *"Hunter kazanma oranı grafiği göster"*\n• *"Harita bazlı maç dağılımı"*\n• *"Anlık CCU durumu"*`,
    timestamp: timeStr,
    badge: 'AI Copilot',
  };
}
