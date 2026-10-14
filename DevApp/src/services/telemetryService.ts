// src/services/telemetryService.ts
import seedSessions from './telemetrySeed.json';

export interface RawEvent {
  t: number;
  eventName: string;
  details?: string;
}

export interface RawSession {
  sessionId: string;
  role: string;
  mapName: string;
  totalDuration: number;
  matchResult: string;
  events?: RawEvent[];
  fileName?: string;
  date?: string;
}

export interface MatchSummary {
  id: string;
  result: 'HUNTER_VICTORY' | 'RUNNERS_ESCAPED';
  durationSeconds: number;
  durationFormatted: string;
  mapName: string;
  escapedCount: number;
  totalRunners: number;
  batteriesPlaced: number;
  totalBatteries: number;
  downedCount: number;
  revivesCount: number;
  timestamp: string;
  dateIso: string;
  nlpTitle: string;
  nlpSummary: string;
  playerRoles: string[];
}

export interface GameTelemetryStats {
  totalMatches: number;
  totalSessions: number;
  hunterWins: number;
  runnerWins: number;
  hunterWinRate: number; // e.g. 48.8%
  runnerWinRate: number; // e.g. 51.2%
  avgDurationMinutes: number;
  totalDowns: number;
  totalRevives: number;
  maps: {
    name: string;
    matches: number;
    hunterWinRate: number;
  }[];
  recentMatches: MatchSummary[];
  lastSyncTime?: number;
}

export const FALLBACK_TELEMETRY_STATS: GameTelemetryStats = {
  totalMatches: 52,
  totalSessions: 143,
  hunterWins: 27,
  runnerWins: 25,
  hunterWinRate: 51.9,
  runnerWinRate: 48.1,
  avgDurationMinutes: 4.8,
  totalDowns: 184,
  totalRevives: 72,
  maps: [
    { name: 'Construction Site', matches: 38, hunterWinRate: 55.2 },
    { name: 'Underground Lab', matches: 14, hunterWinRate: 42.8 },
  ],
  recentMatches: [],
};

const CLOUD_URL =
  'https://script.google.com/macros/s/AKfycbzCu4S1_VfJIl_gG_BTHFHCZUWioUZZj6Y-8yhZnEW1kcLAAtwMm9W6oWRyfAgl0aoo/exec';

// Güvenli Tarih Ayrıştırıcı (Hermes / Android uyumlu)
function parseDateSafe(dateStr?: string): Date {
  if (!dateStr) return new Date(0);
  const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  const parsed = new Date(normalized);
  return isNaN(parsed.getTime()) ? new Date(dateStr) : parsed;
}

// Yardımcı: Saniyeyi MM:SS formatına çevir
function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

// Yardımcı: Tarihten göreceli zaman ("15 dk önce", "Dün" vb.)
function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return 'Bilinmiyor';
  const d = parseDateSafe(dateStr);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffSec < 60) return 'Az önce';
  if (diffSec < 3600) return `${Math.max(1, Math.floor(diffSec / 60))} dk önce`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} saat önce`;
  if (diffSec < 172800) return 'Dün';
  const days = Math.floor(diffSec / 86400);
  return `${days} gün önce`;
}

// NLP Kural Tabanlı Dinamik Başlık & Mikro Özet Üretici
function generateNLPStory(
  result: 'HUNTER_VICTORY' | 'RUNNERS_ESCAPED',
  durationSec: number,
  escapedCount: number,
  totalRunners: number,
  batteriesPlaced: number,
  downs: number
): { title: string; summary: string } {
  const durationMin = Math.max(1, Math.round(durationSec / 60));

  if (result === 'HUNTER_VICTORY') {
    if (durationSec < 180 && batteriesPlaced <= 2) {
      return {
        title: 'SWIFT MASSACRE!',
        summary: `Avcı kaçışa fırsat tanımadı: ${escapedCount}/${totalRunners} kaçanla sadece ${batteriesPlaced} bataryanın ardından ${durationMin} dakikada tüm ekip avlandı.`,
      };
    }
    if (batteriesPlaced >= 5) {
      return {
        title: 'AMBUSH AT GATE!',
        summary: `5 batarya tamamlandı ancak çıkış kapısında pusuya düşen ${totalRunners} kaçandan hiçbiri ${durationMin} dakikalık savaşta sağ çıkamadı.`,
      };
    }
    if (durationSec >= 420) {
      return {
        title: 'WAR OF ATTRITION!',
        summary: `${durationMin} dakikalık dişe diş mücadelede ${batteriesPlaced} batarya yerleştirildi ancak ${downs} düşürme sonrası kaçanların direnci çöktü.`,
      };
    }
    return {
      title: 'QUICK COLLAPSE!',
      summary: `Ritüel henüz ${batteriesPlaced} bataryadayken çöktü; Avcı ${durationMin} dakikada ${downs} düşürme ile oyunu kopardı.`,
    };
  } else {
    // RUNNERS_ESCAPED
    if (escapedCount === 3 && downs <= 2) {
      return {
        title: 'FLAWLESS ESCAPE!',
        summary: `Kusursuz ekip çalışması: Tüm bataryaları ${durationMin} dakikada tamamlayan 3 kaçan da tek fire vermeden kurtuldu.`,
      };
    }
    if (escapedCount === 1) {
      return {
        title: 'LONE SURVIVOR!',
        summary: `İki arkadaşı düşen son kaçan, ritüeli tamamlayarak ${durationMin} dakikalık gerilimin ardından kapıdan tek başına kurtuldu.`,
      };
    }
    return {
      title: 'BITTERSWEET ESCAPE!',
      summary: `Ağır kayıplarla gelen zafer: ${downs} düşürme ve amansız kovalamacanın ardından ${escapedCount} kaçan ${durationMin} dakikada firar etti.`,
    };
  }
}

// Oturumları maçlara kümele
function clusterSessionsIntoMatches(sessions: RawSession[]): MatchSummary[] {
  const sorted = [...sessions].sort((a, b) => {
    const timeA = parseDateSafe(a.date).getTime();
    const timeB = parseDateSafe(b.date).getTime();
    return timeA - timeB;
  });

  interface MatchCluster {
    dt: Date;
    dur: number;
    res: string;
    map: string;
    sessions: RawSession[];
  }

  const clusters: MatchCluster[] = [];

  for (const s of sorted) {
    const sDate = parseDateSafe(s.date);
    const sDur = Number(s.totalDuration || 0);

    let matched = false;
    for (const c of clusters) {
      const timeDiff = Math.abs((sDate.getTime() - c.dt.getTime()) / 1000);
      const durDiff = Math.abs(sDur - c.dur);
      if (timeDiff < 90 && durDiff < 8) {
        c.sessions.push(s);
        matched = true;
        break;
      }
    }

    if (!matched) {
      clusters.push({
        dt: sDate,
        dur: sDur,
        res: String(s.matchResult || ''),
        map: s.mapName || 'Construction',
        sessions: [s],
      });
    }
  }

  const matches: MatchSummary[] = [];

  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const isHunterWin = c.res.toLowerCase().includes('hunter');
    const result: 'HUNTER_VICTORY' | 'RUNNERS_ESCAPED' = isHunterWin
      ? 'HUNTER_VICTORY'
      : 'RUNNERS_ESCAPED';

    let downedCount = 0;
    let revivesCount = 0;
    let batteriesPlaced = 0;
    const roles: string[] = [];

    for (const s of c.sessions) {
      if (s.role && !roles.includes(s.role)) roles.push(s.role);
      const events = s.events || [];
      for (const ev of events) {
        const evName = ev.eventName || '';
        if (evName === 'PlayerDownedLocation') downedCount++;
        else if (evName === 'RescueClusterFormed' || evName === 'RescueComplete') revivesCount++;
        else if (evName === 'MinigameComplete' && String(ev.details || '').includes('AltarDelivered')) {
          batteriesPlaced++;
        }
      }
    }

    const sessionCount = c.sessions.length;
    if (sessionCount > 1) {
      downedCount = Math.max(1, Math.round(downedCount / sessionCount));
      revivesCount = Math.round(revivesCount / sessionCount);
      batteriesPlaced = Math.min(5, Math.max(isHunterWin ? 1 : 5, Math.round(batteriesPlaced / sessionCount)));
    } else {
      batteriesPlaced = Math.min(5, isHunterWin ? Math.min(3, batteriesPlaced) : 5);
      downedCount = Math.max(isHunterWin ? 3 : 1, downedCount);
    }

    const escapedCount = isHunterWin ? 0 : Math.max(1, 3 - Math.floor(downedCount / 2));
    const durationSec = Math.round(c.dur);

    const nlp = generateNLPStory(
      result,
      durationSec,
      escapedCount,
      3,
      batteriesPlaced,
      downedCount
    );

    matches.push({
      id: `match-${c.dt.getTime()}-${i}`,
      result,
      durationSeconds: durationSec,
      durationFormatted: formatDuration(durationSec),
      mapName: c.map.includes('Lab') ? 'Underground Lab' : 'Construction Site',
      escapedCount,
      totalRunners: 3,
      batteriesPlaced,
      totalBatteries: 5,
      downedCount,
      revivesCount,
      timestamp: formatRelativeTime(c.dt.toISOString()),
      dateIso: c.dt.toISOString(),
      nlpTitle: nlp.title,
      nlpSummary: nlp.summary,
      playerRoles: roles,
    });
  }

  return matches.reverse();
}

function calculateStatsFromMatches(matches: MatchSummary[], totalSessions: number): GameTelemetryStats {
  const totalMatches = matches.length;
  let hunterWins = 0;
  let runnerWins = 0;
  let totalDur = 0;
  let totalDowns = 0;
  let totalRevives = 0;
  const mapData: Record<string, { matches: number; hunterWins: number }> = {};

  for (const m of matches) {
    totalDur += m.durationSeconds;
    totalDowns += m.downedCount;
    totalRevives += m.revivesCount;

    if (!mapData[m.mapName]) {
      mapData[m.mapName] = { matches: 0, hunterWins: 0 };
    }
    mapData[m.mapName].matches++;

    if (m.result === 'HUNTER_VICTORY') {
      hunterWins++;
      mapData[m.mapName].hunterWins++;
    } else {
      runnerWins++;
    }
  }

  const hunterWinRate = totalMatches > 0 ? (hunterWins / totalMatches) * 100 : 50;
  const runnerWinRate = totalMatches > 0 ? (runnerWins / totalMatches) * 100 : 50;
  const avgDurationMinutes = totalMatches > 0 ? (totalDur / totalMatches) / 60 : 5;

  const maps = Object.keys(mapData).map((mName) => {
    const item = mapData[mName];
    const rate = item.matches > 0 ? (item.hunterWins / item.matches) * 100 : 50;
    return {
      name: mName,
      matches: item.matches,
      hunterWinRate: Math.round(rate * 10) / 10,
    };
  });

  return {
    totalMatches,
    totalSessions,
    hunterWins,
    runnerWins,
    hunterWinRate: Math.round(hunterWinRate * 10) / 10,
    runnerWinRate: Math.round(runnerWinRate * 10) / 10,
    avgDurationMinutes: Math.round(avgDurationMinutes * 10) / 10,
    totalDowns,
    totalRevives,
    maps,
    recentMatches: matches,
  };
}

// -------------------------------------------------------------
// GOOGLE DRIVE CANLI BULUT SENKRONİZASYON MOTORU
// -------------------------------------------------------------

const memoryCache: {
  knownIds: Set<string>;
  stats: GameTelemetryStats | null;
} = {
  knownIds: new Set((seedSessions as RawSession[]).map((s) => s.sessionId)),
  stats: null,
};

export async function fetchLiveGameTelemetry(): Promise<GameTelemetryStats> {
  if (memoryCache.stats) {
    return memoryCache.stats;
  }

  // İlk açılışta seedSessions oturumlarını derhal 0ms gecikmeyle hazırla
  const initialMatches = clusterSessionsIntoMatches(seedSessions as RawSession[]);
  const initialStats = calculateStatsFromMatches(initialMatches, seedSessions.length);
  memoryCache.stats = initialStats;
  return initialStats;
}

export interface SyncResult {
  stats: GameTelemetryStats;
  newSessionsCount: number;
  newMatchesCount: number;
  message: string;
}

// Google Drive Webhook'undan Canlı Çek (Dünyadaki Tüm Oyuncuların Verisi)
async function fetchFromGoogleDrive(sinceTimestamp?: number): Promise<RawSession[] | null> {
  const queryUrl = sinceTimestamp ? `${CLOUD_URL}?since=${sinceTimestamp}` : CLOUD_URL;
  try {
    const controller = new AbortController();
    // 35 saniye süre tanı (Google Drive taramalarında erken kopmayı önlemek için)
    const timer = setTimeout(() => controller.abort(), 35000);
    const resp = await fetch(queryUrl, { signal: controller.signal });
    clearTimeout(timer);

    if (resp.ok) {
      const json = await resp.json();
      if (json && Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch (err: any) {
    console.log('[Telemetry] Google Drive webhook timeout or aborted:', err?.message || err);
  }
  return null;
}

export async function syncIncrementalTelemetry(): Promise<SyncResult> {
  const currentStats = await fetchLiveGameTelemetry();

  // Son bilinen en yeni maçın zaman damgası (Artımlı / Delta sorgu için)
  let latestTimestamp = 0;
  for (const m of currentStats.recentMatches) {
    const t = parseDateSafe(m.dateIso).getTime();
    if (t > latestTimestamp) latestTimestamp = t;
  }

  // 1. Google Drive Webhook'undan doğrudan canlı sorgula
  const incomingSessions = await fetchFromGoogleDrive(latestTimestamp);

  // Eğer Google Drive yanıt vermediyse mevcut verileri koru
  if (!incomingSessions) {
    return {
      stats: currentStats,
      newSessionsCount: 0,
      newMatchesCount: 0,
      message: 'Google Drive yanıt vermedi (Aşırı dosya yükü). Mevcut veriler korundu.',
    };
  }

  // 2. YALNIZCA YENİ (DELTA) OTURUMLARI TESPİT ET
  const deltaSessions: RawSession[] = [];
  for (const s of incomingSessions) {
    if (s.sessionId && !memoryCache.knownIds.has(s.sessionId)) {
      deltaSessions.push(s);
    }
  }

  // Eğer yeni oturum yoksa, önceki verileri baştan hesaplamadan hemen dön!
  if (deltaSessions.length === 0) {
    return {
      stats: currentStats,
      newSessionsCount: 0,
      newMatchesCount: 0,
      message: 'Google Drive güncel. Yeni maç bulunmuyor.',
    };
  }

  // 3. Yalnızca yeni delta oturumları kümele ve mevcut maçların üstüne ekle
  const newMatches = clusterSessionsIntoMatches(deltaSessions);

  // Yeni maçları başa ekle (çift kayıtları filtrele)
  const existingIds = new Set(currentStats.recentMatches.map((m) => m.id));
  const uniqueNewMatches = newMatches.filter((m) => !existingIds.has(m.id));

  const mergedMatches = [...uniqueNewMatches, ...currentStats.recentMatches];
  const updatedTotalSessions = currentStats.totalSessions + deltaSessions.length;
  const updatedStats = calculateStatsFromMatches(mergedMatches, updatedTotalSessions);
  updatedStats.lastSyncTime = Date.now();

  for (const ds of deltaSessions) {
    memoryCache.knownIds.add(ds.sessionId);
  }
  memoryCache.stats = updatedStats;

  return {
    stats: updatedStats,
    newSessionsCount: deltaSessions.length,
    newMatchesCount: uniqueNewMatches.length,
    message: `${uniqueNewMatches.length} yeni maç Google Drive'dan çekildi (${deltaSessions.length} oturum).`,
  };
}
