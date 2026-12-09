// src/context/GameContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameInfo, GameStatus, SteamworksStats } from '../types/models';
import { fetchSteamMetrics, SteamMetrics } from '../services/steamService';
import {
  fetchLiveGameTelemetry,
  syncIncrementalTelemetry,
  GameTelemetryStats,
  FALLBACK_TELEMETRY_STATS,
} from '../services/telemetryService';

export type { GameInfo, GameStatus, SteamworksStats };

export const INITIAL_GAMES: GameInfo[] = [
  {
    id: 'echophobia_main',
    name: 'Echophobia',
    genre: 'Asymmetric Horror (1v3)',
    steamAppId: '4248140',
    icon: 'game-controller',
    headerImage:
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4248140/2ae02275837416bab1105e9778b79d3c8f8ffb8d/header.jpg',
    status: 'unreleased',
    isLive: false,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: 'Şubat 2027',
  },
  {
    id: 'echophobia_demo',
    name: 'Echophobia Demo',
    genre: 'Asymmetric Horror Demo',
    steamAppId: '5302560',
    icon: 'flask',
    headerImage:
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5302560/5f130f2c8c52afdad1540d1afd41721e6769773b/header.jpg',
    status: 'demo',
    isLive: true,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: '27 Eyl 2026',
  },
  {
    id: 'echophobia_playtest',
    name: 'Echophobia Playtest',
    genre: 'Kapalı Test Sürümü',
    steamAppId: '4269450',
    icon: 'shield-checkmark',
    headerImage:
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4248140/2ae02275837416bab1105e9778b79d3c8f8ffb8d/header.jpg',
    status: 'playtest',
    isLive: false,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: 'Playtest Aktif',
  },
];

interface GameContextType {
  activeGame: GameInfo;
  allGames: GameInfo[];
  steamworksApiKey: string;
  isApiKeyConfigured: boolean;
  steamMetrics: SteamMetrics | null;
  telemetryStats: GameTelemetryStats;
  isLoadingData: boolean;
  isGlobalRefreshing: boolean;
  globalSyncMessage: string | null;
  lastSyncedAt: string;
  setSteamworksApiKey: (key: string) => void;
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
  const [activeGameId, setActiveGameId] = useState<string>('echophobia_main');
  const [steamworksApiKey, setSteamworksApiKeyState] = useState<string>(
    'CE7D84A63EE542BB79AC8E598761B09F'
  );

  // Merkezi canlı veri deposu (tüm sekmeler & ekranlar buradan beslenir)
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
    AsyncStorage.setItem('@all_games_data', JSON.stringify(games)).catch(() => {});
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
          steamworksStats: m.partnerDashboard || g.steamworksStats,
        };
      });
      AsyncStorage.setItem('@all_games_data', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  // Başlangıçta kayıtlı anahtar, oyun listesi ve yerel telemetriyi yükle
  useEffect(() => {
    let active = true;

    Promise.all([
      AsyncStorage.getItem('@steamworks_api_key'),
      AsyncStorage.getItem('@all_games_data'),
      fetchLiveGameTelemetry(),
    ])
      .then(([savedKey, savedGames, cachedTelemetry]) => {
        if (!active) return;

        if (savedKey !== null) {
          setSteamworksApiKeyState(savedKey);
        } else {
          AsyncStorage.setItem('@steamworks_api_key', 'CE7D84A63EE542BB79AC8E598761B09F').catch(
            () => {}
          );
        }

        if (savedGames) {
          try {
            const parsed = JSON.parse(savedGames);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setAllGames(parsed);
            }
          } catch {}
        }

        setTelemetryStats(cachedTelemetry);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const activeGame =
    allGames.find((g) => g.id === activeGameId) || allGames[0] || INITIAL_GAMES[0];
  const steamMetrics = metricsByGameId[activeGame.id] || null;

  // Aktif oyun veya API anahtarı değiştiğinde o oyunun canlı verilerini çek
  useEffect(() => {
    let active = true;
    const targetGame =
      allGamesRef.current.find((g) => g.id === activeGameId) ||
      allGamesRef.current[0] ||
      INITIAL_GAMES[0];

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

  // GLOBAL YENİLEME: Herhangi bir sayfada aşağı çekildiğinde TÜM UYGULAMAYI günceller!
  const refreshAllAppData = useCallback(async () => {
    if (isGlobalRefreshing) return;
    setIsGlobalRefreshing(true);
    setGlobalSyncMessage('Tüm Steam ve telemetri verileri yenileniyor...');

    try {
      const gamesSnapshot = allGamesRef.current;
      const keySnapshot = apiKeyRef.current;

      // 1. Önce aktif oyun + diğer tüm oyunların canlı Steam verilerini ve Telemetriyi paralel yenile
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

      setMetricsByGameId((prev) => ({ ...prev, ...freshMap }));
      applyMetricsToGameList(freshMap);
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

  const setSteamworksApiKey = (key: string) => {
    const trimmed = key.trim();
    setSteamworksApiKeyState(trimmed);
    if (trimmed) {
      AsyncStorage.setItem('@steamworks_api_key', trimmed).catch(() => {});
    } else {
      AsyncStorage.removeItem('@steamworks_api_key').catch(() => {});
      setMetricsByGameId({});
      const cleared = allGames.map((g) => ({
        ...g,
        totalWishlists: 0,
        steamworksStats: undefined,
      }));
      saveGamesToStorage(cleared);
    }
  };

  const isApiKeyConfigured = Boolean(steamworksApiKey && steamworksApiKey.trim().length >= 16);

  const updateGame = useCallback((gameId: string, updates: Partial<GameInfo>) => {
    setAllGames((prev) => {
      const updated = prev.map((g) => (g.id === gameId ? { ...g, ...updates } : g));
      AsyncStorage.setItem('@all_games_data', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const refreshGameCCU = useCallback(
    async (gameId: string) => {
      const target = allGamesRef.current.find((g) => g.id === gameId);
      if (!target || !target.steamAppId) return;

      try {
        const resp = await fetch(
          `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${target.steamAppId}`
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
    const updated = [...allGames, newGame];
    saveGamesToStorage(updated);
    setActiveGameId(newId);
    return newGame;
  };

  const deleteGame = (gameId: string): boolean => {
    if (allGames.length <= 1) {
      return false;
    }
    const filtered = allGames.filter((g) => g.id !== gameId);
    saveGamesToStorage(filtered);
    if (activeGameId === gameId) {
      setActiveGameId(filtered[0].id);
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
      AsyncStorage.setItem('@all_games_data', JSON.stringify(updated)).catch(() => {});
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
        steamMetrics,
        telemetryStats,
        isLoadingData,
        isGlobalRefreshing,
        globalSyncMessage,
        lastSyncedAt,
        setSteamworksApiKey,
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
