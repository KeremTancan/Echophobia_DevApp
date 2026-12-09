// src/types/models.ts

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
