import { ECHOPHOBIA_STEAM_METRICS, SteamMetrics } from './steamService';
import { FALLBACK_TELEMETRY_STATS } from './telemetryService';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  timestamp: string;
  badge?: string;
  actions?: { label: string; actionId: string }[];
}

export function generateCopilotResponse(query: string, currentMetrics?: SteamMetrics): ChatMessage {
  const q = query.toLowerCase().trim();
  const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const metrics = currentMetrics || ECHOPHOBIA_STEAM_METRICS;

  // 1. Steam Wishlist
  if (q.includes('wishlist') || q.includes('istek') || q.includes('hedef')) {
    const wl = metrics.wishlist;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `📊 **Steam Wishlist Durumu:**\nŞu anda toplam **${wl.total.toLocaleString()}** istek listeniz bulunuyor.\n\n• Son 24 saat: **+${wl.dailyChange}**\n• Bu hafta: **+${wl.weeklyChange}**\n• Tahmini dönüşüm oranı: **%${wl.conversionRate}**\n\n💡 *Tavsiye: Bir sonraki Steam Next Fest için fragman güncellemesi wishlist ivmesini %30 daha artırabilir.*`,
      timestamp: timeStr,
      badge: 'Steam Insights',
    };
  }

  // 2. Steam Gelir & Satış
  if (q.includes('satış') || q.includes('gelir') || q.includes('revenue') || q.includes('para') || q.includes('kazanç')) {
    const sales = metrics.sales;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: sales.unitsSold > 0
        ? `💰 **Finansal Performans & Satış:**\n• Toplam Satış Adedi: **${sales.unitsSold.toLocaleString()} kopya**\n• Brüt Gelir: **$${sales.grossRevenueUSD.toLocaleString()}**\n• Net Tahmini Hakediş (Vergi & Steam sonrası): **$${sales.netRevenueUSD.toLocaleString()}**\n• İade Oranı: **%${sales.refundRate}**\n• Ortalama Oynama Süresi: **${sales.averagePlaytimeHours} saat**`
        : `💰 **Finansal Performans & Satış:**\n• Oyun şu anda çıkış öncesi (unreleased) aşamasında olduğu için ticari satış henüz başlamamıştır.\n• Toplam Satış: **0 kopya**\n• Brüt & Net Gelir: **$0.00**\n• İade: **0**\n\n💡 *Not: Gelir potansiyeli ${metrics.wishlist.total} adet birikmiş istek listesi (wishlist) ve demo ilgisi üzerinden lansmanda realize olacaktır.*`,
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
      text: `👥 **Anlık Oyuncu (CCU) Analizi:**\n• Şuan Oyunda: **${ccu.current} oyuncu**\n• Son 24 Saat Zirvesi: **${ccu.peak24h} CCU**\n• Tüm Zamanlar Zirvesi: **${ccu.allTimePeak} CCU**\n\n🌍 *En aktif saatler: Avrupa saatiyle 19:00 - 23:00 arası.*`,
      timestamp: timeStr,
      badge: 'Live CCU',
    };
  }

  // 4. Hunter vs Runner Kazanma Oranı / Denge
  if (q.includes('hunter') || q.includes('runner') || q.includes('denge') || q.includes('win rate') || q.includes('oran')) {
    const stats = FALLBACK_TELEMETRY_STATS;
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `⚖️ **Oyun Denge Analizi (Telemetry Engine):**\n• Hunter Kazanma Oranı: **%${stats.hunterWinRate}** (${stats.hunterWins} maç)\n• Runner Kazanma Oranı: **%${stats.runnerWinRate}** (${stats.runnerWins} maç)\n• Ortalama Karşılaşma Süresi: **${stats.avgDurationMinutes} dakika**\n\n🔍 **Yorum:** Oyun dengesi 1v3 asimetrik tür için ideal altın oran olan %50/%50 çizgisine çok yakın. Ancak *Construction Site* haritasında Hunter üstünlüğü (%53.8) gözlemleniyor.`,
      timestamp: timeStr,
      badge: 'Game Balance',
    };
  }

  // 5. Haritalar
  if (q.includes('harita') || q.includes('map') || q.includes('construction') || q.includes('lab')) {
    return {
      id: `msg-${Date.now()}`,
      sender: 'copilot',
      text: `🗺️ **Harita Bazlı Metrikler:**\n\n1. **Construction Site** (52 Maç)\n   • Hunter Galibiyeti: %53.8\n   • Dar koridorlar Hunter'ın Echo yeteneğine avantaj sağlıyor.\n\n2. **Underground Lab** (32 Maç)\n   • Runner Galibiyeti: %59.4\n   • Çoklu kaçış rotaları ve batarya yuvalarının ayrık olması Runner'ların ritüeli tamamlamasını kolaylaştırıyor.`,
      timestamp: timeStr,
      badge: 'Map Telemetry',
    };
  }

  // Default / Genel Asistan
  return {
    id: `msg-${Date.now()}`,
    sender: 'copilot',
    text: `🤖 Selam Geliştirici! Echophobia ve Steam verilerinizi analiz ediyorum.\n\nBana şunları sorabilirsiniz:\n• *"Wishlist durumumuz nasıl?"*\n• *"Hunter kazanma oranı kaç?"*\n• *"Steam satış ve gelir özeti ver"*\n• *"Construction haritasında oyun dengeli mi?"*`,
    timestamp: timeStr,
    badge: 'AI Copilot',
  };
}
