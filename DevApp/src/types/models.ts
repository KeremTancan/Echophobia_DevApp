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

export interface PartnerIdentity {
  partnerId: string;
  partnerName: string;
  verifiedAt: string;
}

export interface GameInfo {
  id: string;
  name: string;
  genre: string;
  steamAppId: string;
  parentAppId?: string;
  partnerPackageId?: number;
  partnerId?: string;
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

// ============================================================
// AI Copilot Backend (api_server.py) JSON Şemaları
// ============================================================
export interface CopilotBarDatum {
  label: string;
  value: number;
  color?: string;
}

export interface CopilotBarChartVisual {
  type: 'bar_chart';
  title: string;
  unit?: string;
  data: CopilotBarDatum[];
}

export interface CopilotTableVisual {
  type: 'table';
  title: string;
  headers: string[];
  rows: string[][];
}

export interface CopilotMetricCardItem {
  label: string;
  value: string;
  subtitle?: string;
  tone?: 'danger' | 'success' | 'warning' | 'info';
}

export interface CopilotMetricCardsVisual {
  type: 'metric_cards';
  title: string;
  cards: CopilotMetricCardItem[];
}

export type CopilotVisualPayload =
  | CopilotBarChartVisual
  | CopilotTableVisual
  | CopilotMetricCardsVisual;

export interface CopilotMeta {
  intent?: string;
  confidence?: number;
  entities?: Record<string, string[]>;
  semantic_sim?: number;
  top_attended_tokens?: [string, number][];
  rag_sources?: { title: string; score: number }[];
  engine?: string;
  memory_turns?: number;
}

export interface CopilotHealthStatus {
  status: string;
  service?: string;
  version?: string;
  llm_available: boolean;
  llm_model: string | null;
  installed_models?: string[];
  nlu_architecture?: string;
  total_matches: number;
  total_raw_files: number;
}
