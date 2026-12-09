// src/types/models.ts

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

export interface SteamDeveloperUser {
  steamId64: string;
  personaName: string;
  avatarUrl: string;
  profileUrl: string;
  customUrl?: string;
  onlineState: 'online' | 'in-game' | 'offline';
  stateMessage?: string;
  realName?: string;
  location?: string;
  memberSince?: string;
  authMethod: 'steam_openid';
  loggedInAt: string;
}

export type TaskStatus = 'open' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskCategory = 'bug' | 'balance' | 'feature' | 'steam';

export interface DevTask {
  id: string;
  gameId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  color?: string;
  subtitle?: string;
}

export interface AnalyticsChartSpec {
  id?: string;
  type: 'bar' | 'horizontal_bar' | 'comparison' | 'distribution';
  title: string;
  subtitle?: string;
  unit?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  items: AnalyticsChartPoint[];
}
