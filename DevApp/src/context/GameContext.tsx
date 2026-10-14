// src/context/GameContext.tsx
import React, { createContext, useContext, useState } from 'react';

export interface GameInfo {
  id: string;
  name: string;
  genre: string;
  steamAppId: string;
  icon: string;
  isLive: boolean;
  activePlayersCCU: number;
  totalWishlists: number;
}

export const DEMO_GAMES: GameInfo[] = [
  {
    id: 'echophobia',
    name: 'Echophobia',
    genre: 'Asymmetric Horror (1v3)',
    steamAppId: '2849100',
    icon: 'game-controller',
    isLive: true,
    activePlayersCCU: 48,
    totalWishlists: 14250,
  },
  {
    id: 'equigait',
    name: 'EquiGait AI',
    genre: 'Simulation / Sports AI',
    steamAppId: '3102400',
    icon: 'analytics',
    isLive: false,
    activePlayersCCU: 0,
    totalWishlists: 3410,
  },
  {
    id: 'cargame',
    name: 'Neon Drift 2026',
    genre: 'Arcade Racing',
    steamAppId: '2981020',
    icon: 'car-sport',
    isLive: true,
    activePlayersCCU: 112,
    totalWishlists: 8900,
  },
];

interface GameContextType {
  activeGame: GameInfo;
  allGames: GameInfo[];
  selectGame: (gameId: string) => void;
  addNewGame: (game: GameInfo) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [allGames, setAllGames] = useState<GameInfo[]>(DEMO_GAMES);
  const [activeGameId, setActiveGameId] = useState<string>('echophobia');

  const activeGame = allGames.find((g) => g.id === activeGameId) || allGames[0];

  const selectGame = (gameId: string) => {
    setActiveGameId(gameId);
  };

  const addNewGame = (game: GameInfo) => {
    setAllGames((prev) => [...prev, game]);
    setActiveGameId(game.id);
  };

  return (
    <GameContext.Provider
      value={{
        activeGame,
        allGames,
        selectGame,
        addNewGame,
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
