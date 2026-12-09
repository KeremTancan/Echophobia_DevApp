// src/context/GameContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type GameStatus = 'unreleased' | 'demo' | 'released' | 'playtest';

export interface SteamworksStats {
  lifetimeRevenueGross: number;
  lifetimeRevenueNet: number;
  lifetimeSteamUnits: number;
  lifetimeFreeLicenses: number;
  lifetimeTotalUnits: number;
  lifetimeUnitsReturned: number;
  currentPlayers: number;
  dailyActiveUsers: number;
  lifetimeUniqueUsers: number;
  medianTimePlayedMinutes: number;
  wishlists: number;
  todayComplimentaryUnits: number;
  todayTotalUnits: number;
  todayTotalRevenue: number;
  lastUpdated?: string;
}

export interface GameInfo {
  id: string;
  name: string;
  genre: string;
  steamAppId: string;
  icon?: string;
  headerImage?: string;
  status: GameStatus;
  isLive: boolean;
  activePlayersCCU: number;
  totalWishlists: number;
  releaseDateText?: string;
  priceFormatted?: string;
  apiKey?: string;
  steamworksStats?: SteamworksStats;
}

export const INITIAL_GAMES: GameInfo[] = [
  {
    id: 'echophobia_main',
    name: 'Echophobia',
    genre: 'Asymmetric Horror (1v3)',
    steamAppId: '4248140',
    icon: 'game-controller',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4248140/2ae02275837416bab1105e9778b79d3c8f8ffb8d/header.jpg',
    status: 'unreleased',
    isLive: false,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: 'Şubat 2027',
    steamworksStats: {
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
      lastUpdated: '',
    },
  },
  {
    id: 'echophobia_demo',
    name: 'Echophobia Demo',
    genre: 'Asymmetric Horror Demo',
    steamAppId: '5302560',
    icon: 'flask',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5302560/5f130f2c8c52afdad1540d1afd41721e6769773b/header.jpg',
    status: 'demo',
    isLive: true,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: '27 Eyl 2026',
    steamworksStats: {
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
      lastUpdated: '',
    },
  },
  {
    id: 'echophobia_playtest',
    name: 'Echophobia Playtest',
    genre: 'Kapalı Test Sürümü',
    steamAppId: '4269450',
    icon: 'shield-checkmark',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4248140/2ae02275837416bab1105e9778b79d3c8f8ffb8d/header.jpg',
    status: 'playtest',
    isLive: false,
    activePlayersCCU: 0,
    totalWishlists: 0,
    releaseDateText: 'Playtest Aktif',
    steamworksStats: {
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
      lastUpdated: '',
    },
  },
];

interface GameContextType {
  activeGame: GameInfo;
  allGames: GameInfo[];
  steamworksApiKey: string;
  isApiKeyConfigured: boolean;
  setSteamworksApiKey: (key: string) => void;
  selectGame: (gameId: string) => void;
  addNewGame: (game: Omit<GameInfo, 'id'>) => GameInfo;
  deleteGame: (gameId: string) => boolean;
  updateGame: (gameId: string, updates: Partial<GameInfo>) => void;
  updateSteamworksStats: (gameId: string, stats: Partial<SteamworksStats>) => void;
  refreshGameCCU: (gameId: string) => Promise<void>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [allGames, setAllGames] = useState<GameInfo[]>(INITIAL_GAMES);
  const [activeGameId, setActiveGameId] = useState<string>('echophobia_main');
  const [steamworksApiKey, setSteamworksApiKeyState] = useState<string>('CE7D84A63EE542BB79AC8E598761B09F');

  useEffect(() => {
    // 1. API Anahtarını yükle
    AsyncStorage.getItem('@steamworks_api_key').then((savedKey) => {
      if (savedKey !== null) {
        setSteamworksApiKeyState(savedKey);
      } else {
        AsyncStorage.setItem('@steamworks_api_key', 'CE7D84A63EE542BB79AC8E598761B09F');
      }
    });

    // 2. Kaydedilmiş oyun & panel verilerini yerel depolamadan yükle
    AsyncStorage.getItem('@all_games_data').then((savedGames) => {
      if (savedGames) {
        try {
          const parsed = JSON.parse(savedGames);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setAllGames(parsed);
          }
        } catch {}
      }
    });
  }, []);

  const saveGamesToStorage = (games: GameInfo[]) => {
    setAllGames(games);
    AsyncStorage.setItem('@all_games_data', JSON.stringify(games)).catch(() => {});
  };

  const setSteamworksApiKey = (key: string) => {
    const trimmed = key.trim();
    setSteamworksApiKeyState(trimmed);
    if (trimmed) {
      AsyncStorage.setItem('@steamworks_api_key', trimmed);
    } else {
      AsyncStorage.removeItem('@steamworks_api_key');
      // Kullanıcı isteği: Steam API girili değilse 0 yaz, boş olsun
      const cleared = allGames.map((g) => ({
        ...g,
        totalWishlists: 0,
        steamworksStats: g.steamworksStats ? { ...g.steamworksStats, wishlists: 0 } : undefined,
      }));
      saveGamesToStorage(cleared);
    }
  };

  const isApiKeyConfigured = Boolean(steamworksApiKey && steamworksApiKey.trim().length >= 16);

  const activeGame = allGames.find((g) => g.id === activeGameId) || allGames[0] || INITIAL_GAMES[0];

  const updateGame = (gameId: string, updates: Partial<GameInfo>) => {
    setAllGames((prev) => {
      const updated = prev.map((g) => (g.id === gameId ? { ...g, ...updates } : g));
      AsyncStorage.setItem('@all_games_data', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  // Aktif oyunun CCU'sunu Steam'den çekip güncelleme
  const refreshGameCCU = async (gameId: string) => {
    const target = allGames.find((g) => g.id === gameId);
    if (!target || !target.steamAppId) return;

    try {
      const resp = await fetch(
        `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${target.steamAppId}`
      );
      if (resp.ok) {
        const json = await resp.json();
        const count = json?.response?.player_count ?? 0;
        updateGame(gameId, { activePlayersCCU: count, isLive: count > 0 || target.status === 'demo' });
      }
    } catch {
      // Hata olursa mevcut değeri koru
    }
  };

  useEffect(() => {
    let active = true;
    const target = allGames.find((g) => g.id === activeGameId);
    if (!target || !target.steamAppId) return;

    fetch(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${target.steamAppId}`
    )
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const count = json?.response?.player_count ?? 0;
        updateGame(activeGameId, { activePlayersCCU: count, isLive: count > 0 || target.status === 'demo' });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGameId]);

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
    refreshGameCCU(newId);
    return newGame;
  };

  const deleteGame = (gameId: string): boolean => {
    if (allGames.length <= 1) {
      return false; // Son kalan oyunu silmeye izin verme
    }
    const filtered = allGames.filter((g) => g.id !== gameId);
    saveGamesToStorage(filtered);
    if (activeGameId === gameId) {
      setActiveGameId(filtered[0].id);
    }
    return true;
  };

  const updateSteamworksStats = (gameId: string, stats: Partial<SteamworksStats>) => {
    const updated = allGames.map((g) => {
      if (g.id !== gameId) return g;
      const currentStats = g.steamworksStats || {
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
          lastUpdated: new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }),
        },
      };
    });
    saveGamesToStorage(updated);
  };

  return (
    <GameContext.Provider
      value={{
        activeGame,
        allGames,
        steamworksApiKey,
        isApiKeyConfigured,
        setSteamworksApiKey,
        selectGame,
        addNewGame,
        deleteGame,
        updateGame,
        updateSteamworksStats,
        refreshGameCCU,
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
