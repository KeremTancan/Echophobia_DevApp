// src/context/GameContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameInfo, GameStatus, PartnerIdentity, SteamworksStats } from '../types/models';
import { fetchSteamMetrics, SteamMetrics } from '../services/steamService';
import {
  fetchLiveGameTelemetry,
  syncIncrementalTelemetry,
  GameTelemetryStats,
  FALLBACK_TELEMETRY_STATS,
} from '../services/telemetryService';

export type { GameInfo, GameStatus, PartnerIdentity, SteamworksStats };

const GAMES_STORAGE_KEY = '@devapp_games_v2';
const API_KEY_STORAGE_KEY = '@devapp_partner_api_key_v2';
const PARTNER_IDENTITY_KEY = '@devapp_partner_identity_v2';

export const INITIAL_GAMES: GameInfo[] = [];

interface GameContextType {
  activeGame: GameInfo | null;
  allGames: GameInfo[];
  steamworksApiKey: string;
  isApiKeyConfigured: boolean;
  partnerIdentity: PartnerIdentity | null;
  steamMetrics: SteamMetrics | null;
  telemetryStats: GameTelemetryStats;
  isLoadingData: boolean;
  isGlobalRefreshing: boolean;
  globalSyncMessage: string | null;
  lastSyncedAt: string;
  setSteamworksApiKey: (key: string, identity?: PartnerIdentity | null) => void;
  setPartnerIdentity: (identity: PartnerIdentity | null) => void;
  selectGame: (gameId: string) => void;
  addNewGame: (game: Omit<GameInfo, 'id'>) => GameInfo;
  deleteGame: (gameId: string) => boolean;
  updateGame: (gameId: string, updates: Partial<GameInfo>) => void;
  updateSteamworksStats: (gameId: string, stats: Partial<SteamworksStats>) => void;
  refreshGameCCU: (gameId: string) => Promise<void>;
  refreshAllAppData: () => Promise<void>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [allGames, setAllGames] = useState<GameInfo[]>(INITIAL_GAMES);
  const [activeGameId, setActiveGameId] = useState<string>('');
  const [steamworksApiKey, setSteamworksApiKeyState] = useState<string>('');
  const [partnerIdentity, setPartnerIdentityState] = useState<PartnerIdentity | null>(null);

  const [metricsByGameId, setMetricsByGameId] = useState<Record<string, SteamMetrics>>({});
  const [telemetryStats, setTelemetryStats] = useState<GameTelemetryStats>(FALLBACK_TELEMETRY_STATS);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [isGlobalRefreshing, setIsGlobalRefreshing] = useState<boolean>(false);
  const [globalSyncMessage, setGlobalSyncMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const allGamesRef = useRef<GameInfo[]>(allGames);
  const apiKeyRef = useRef<string>(steamworksApiKey);

  useEffect(() => {
    allGamesRef.current = allGames;
  }, [allGames]);

  useEffect(() => {
    apiKeyRef.current = steamworksApiKey;
  }, [steamworksApiKey]);

  const saveGamesToStorage = useCallback((games: GameInfo[]) => {
    setAllGames(games);
    AsyncStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(games)).catch(() => {});
  }, []);

  const setPartnerIdentity = useCallback((identity: PartnerIdentity | null) => {
    setPartnerIdentityState(identity);
    if (identity) {
      AsyncStorage.setItem(PARTNER_IDENTITY_KEY, JSON.stringify(identity)).catch(() => {});
    } else {
      AsyncStorage.removeItem(PARTNER_IDENTITY_KEY).catch(() => {});
    }
  }, []);

  const applyMetricsToGameList = useCallback((metricsMap: Record<string, SteamMetrics>) => {
    setAllGames((prev) => {
      const updated = prev.map((g) => {
        const m = metricsMap[g.id];
        if (!m) return g;
        return {
          ...g,
          activePlayersCCU: m.ccu.current,
          isLive: m.ccu.current > 0 || g.status === 'demo',
          totalWishlists: m.wishlist.total,
          headerImage: m.headerImage || g.headerImage,
          releaseDateText: m.releaseDateText || g.releaseDateText,
          partnerPackageId: m.units.packageId || g.partnerPackageId,
          steamworksStats: m.partnerDashboard || g.steamworksStats,
        };
      });
      AsyncStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  // Başlangıçta kullanıcının kendi kayıtlı anahtarını, partner kimliğini ve oyunlarını yükle
  useEffect(() => {
    let active = true;

    Promise.all([
      AsyncStorage.getItem(API_KEY_STORAGE_KEY),
      AsyncStorage.getItem(PARTNER_IDENTITY_KEY),
      AsyncStorage.getItem(GAMES_STORAGE_KEY),
      fetchLiveGameTelemetry(),
    ])
      .then(([savedKey, savedIdentity, savedGames, cachedTelemetry]) => {
        if (!active) return;

        if (savedKey) {
          setSteamworksApiKeyState(savedKey);
        }

        if (savedIdentity) {
          try {
            const parsedId = JSON.parse(savedIdentity) as PartnerIdentity;
            if (parsedId?.partnerId) {
              setPartnerIdentityState(parsedId);
            }
          } catch {}
        }

        if (savedGames) {
          try {
            const parsed = JSON.parse(savedGames) as GameInfo[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setAllGames(parsed);
              setActiveGameId(parsed[0].id);
            }
          } catch {}
        }

        setTelemetryStats(cachedTelemetry);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeGame: GameInfo | null =
    allGames.find((g) => g.id === activeGameId) || allGames[0] || null;
  const steamMetrics = activeGame ? metricsByGameId[activeGame.id] || null : null;

  // Aktif oyun veya API anahtarı değiştiğinde o oyunun canlı verilerini çek
  useEffect(() => {
    const targetGame =
      allGamesRef.current.find((g) => g.id === activeGameId) || allGamesRef.current[0] || null;

    if (!targetGame) {
      return;
    }

    let active = true;
    fetchSteamMetrics(targetGame, steamworksApiKey)
      .then((freshMetrics) => {
        if (!active) return;
        const nextMap = { [targetGame.id]: freshMetrics };
        setMetricsByGameId((prev) => ({ ...prev, ...nextMap }));
        applyMetricsToGameList(nextMap);
        setLastSyncedAt(freshMetrics.syncedAt);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [activeGameId, steamworksApiKey, applyMetricsToGameList]);

  // GLOBAL YENİLEME: Herhangi bir sayfada yenileme tüm oyunlar + telemetriyi yeniler
  const refreshAllAppData = useCallback(async () => {
    if (isGlobalRefreshing) return;
    setIsGlobalRefreshing(true);
    setGlobalSyncMessage('Tüm veriler yenileniyor...');

    try {
      const gamesSnapshot = allGamesRef.current;
      const keySnapshot = apiKeyRef.current;

      const [steamResults, telemetrySyncRes] = await Promise.all([
        Promise.all(
          gamesSnapshot.map(async (g) => {
            const m = await fetchSteamMetrics(g, keySnapshot);
            return { id: g.id, metrics: m };
          })
        ),
        syncIncrementalTelemetry().catch(async () => ({
          stats: await fetchLiveGameTelemetry(),
          message: '',
        })),
      ]);

      const freshMap: Record<string, SteamMetrics> = {};
      steamResults.forEach(({ id, metrics }) => {
        freshMap[id] = metrics;
      });

      if (Object.keys(freshMap).length > 0) {
        setMetricsByGameId((prev) => ({ ...prev, ...freshMap }));
        applyMetricsToGameList(freshMap);
      }
      setTelemetryStats(telemetrySyncRes.stats);

      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      setLastSyncedAt(nowStr);
      setGlobalSyncMessage('Tüm uygulama verileri güncellendi');
      setTimeout(() => setGlobalSyncMessage(null), 2600);
    } catch {
      setGlobalSyncMessage('Bazı veriler güncellenemedi');
      setTimeout(() => setGlobalSyncMessage(null), 2600);
    } finally {
      setIsGlobalRefreshing(false);
      setIsLoadingData(false);
    }
  }, [isGlobalRefreshing, applyMetricsToGameList]);

  const setSteamworksApiKey = useCallback(
    (key: string, identity?: PartnerIdentity | null) => {
      const trimmed = key.trim();
      setSteamworksApiKeyState(trimmed);
      setMetricsByGameId({});

      if (trimmed) {
        AsyncStorage.setItem(API_KEY_STORAGE_KEY, trimmed).catch(() => {});
        if (identity !== undefined) {
          setPartnerIdentity(identity);
        }
      } else {
        AsyncStorage.removeItem(API_KEY_STORAGE_KEY).catch(() => {});
        setPartnerIdentity(null);
      }
    },
    [setPartnerIdentity]
  );

  const isApiKeyConfigured = Boolean(steamworksApiKey && steamworksApiKey.trim().length >= 16);

  const updateGame = useCallback((gameId: string, updates: Partial<GameInfo>) => {
    setAllGames((prev) => {
      const updated = prev.map((g) => (g.id === gameId ? { ...g, ...updates } : g));
      AsyncStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const refreshGameCCU = useCallback(
    async (gameId: string) => {
      const target = allGamesRef.current.find((g) => g.id === gameId);
      if (!target || !target.steamAppId) return;

      try {
        const resp = await fetch(
          `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${encodeURIComponent(
            target.steamAppId
          )}`
        );
        if (resp.ok) {
          const json = await resp.json();
          const count = json?.response?.player_count ?? 0;
          updateGame(gameId, {
            activePlayersCCU: count,
            isLive: count > 0 || target.status === 'demo',
          });
        }
      } catch {}
    },
    [updateGame]
  );

  const selectGame = (gameId: string) => {
    setActiveGameId(gameId);
  };

  const addNewGame = (gameData: Omit<GameInfo, 'id'>): GameInfo => {
    const newId = `game_${Date.now()}`;
    const newGame: GameInfo = {
      ...gameData,
      id: newId,
    };
    const updated = [...allGamesRef.current, newGame];
    allGamesRef.current = updated;
    saveGamesToStorage(updated);
    setActiveGameId(newId);
    return newGame;
  };

  const deleteGame = (gameId: string): boolean => {
    const filtered = allGamesRef.current.filter((g) => g.id !== gameId);
    allGamesRef.current = filtered;
    saveGamesToStorage(filtered);
    setMetricsByGameId((prev) => {
      const next = { ...prev };
      delete next[gameId];
      return next;
    });
    if (activeGameId === gameId) {
      setActiveGameId(filtered[0]?.id || '');
    }
    return true;
  };

  const updateSteamworksStats = (gameId: string, stats: Partial<SteamworksStats>) => {
    setAllGames((prev) => {
      const updated = prev.map((g) => {
        if (g.id !== gameId) return g;
        const currentStats: SteamworksStats = g.steamworksStats || {
          lifetimeRevenueGross: 0,
          lifetimeRevenueNet: 0,
          lifetimeSteamUnits: 0,
          lifetimeFreeLicenses: 0,
          lifetimeTotalUnits: 0,
          lifetimeUnitsReturned: 0,
          currentPlayers: 0,
          dailyActiveUsers: 0,
          lifetimeUniqueUsers: 0,
          medianTimePlayedMinutes: 0,
          wishlists: 0,
          todayComplimentaryUnits: 0,
          todayTotalUnits: 0,
          todayTotalRevenue: 0,
        };
        return {
          ...g,
          steamworksStats: {
            ...currentStats,
            ...stats,
            lastUpdated: new Date().toLocaleDateString('tr-TR', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }),
          },
        };
      });
      AsyncStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  return (
    <GameContext.Provider
      value={{
        activeGame,
        allGames,
        steamworksApiKey,
        isApiKeyConfigured,
        partnerIdentity,
        steamMetrics,
        telemetryStats,
        isLoadingData,
        isGlobalRefreshing,
        globalSyncMessage,
        lastSyncedAt,
        setSteamworksApiKey,
        setPartnerIdentity,
        selectGame,
        addNewGame,
        deleteGame,
        updateGame,
        updateSteamworksStats,
        refreshGameCCU,
        refreshAllAppData,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
