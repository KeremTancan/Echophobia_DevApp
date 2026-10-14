// src/services/steamService.ts

export interface SteamMetrics {
  appId: string;
  gameName: string;
  wishlist: {
    total: number;
    dailyChange: number;
    weeklyChange: number;
    conversionRate: number; // %
  };
  sales: {
    unitsSold: number;
    grossRevenueUSD: number;
    netRevenueUSD: number; // after 30% Steam cut & taxes
    refundRate: number;    // %
    averagePlaytimeHours: number;
  };
  ccu: {
    current: number;
    peak24h: number;
    allTimePeak: number;
  };
  reviews: {
    total: number;
    positivePercent: number;
    status: 'Overwhelmingly Positive' | 'Very Positive' | 'Mostly Positive' | 'Mixed';
    recentSentimentScore: number; // 0-100
  };
  regions: { country: string; code: string; percent: number; sales: number }[];
  wishlistHistory: { date: string; count: number }[];
}

export const ECHOPHOBIA_STEAM_METRICS: SteamMetrics = {
  appId: '2849100',
  gameName: 'Echophobia',
  wishlist: {
    total: 14250,
    dailyChange: +142,
    weeklyChange: +980,
    conversionRate: 14.8,
  },
  sales: {
    unitsSold: 2840,
    grossRevenueUSD: 28371.60,
    netRevenueUSD: 17874.10,
    refundRate: 4.2,
    averagePlaytimeHours: 6.4,
  },
  ccu: {
    current: 48,
    peak24h: 126,
    allTimePeak: 485,
  },
  reviews: {
    total: 218,
    positivePercent: 88,
    status: 'Very Positive',
    recentSentimentScore: 91,
  },
  regions: [
    { country: 'United States', code: 'US', percent: 34, sales: 965 },
    { country: 'Germany', code: 'DE', percent: 18, sales: 511 },
    { country: 'Turkey', code: 'TR', percent: 16, sales: 454 },
    { country: 'United Kingdom', code: 'UK', percent: 12, sales: 340 },
    { country: 'China', code: 'CN', percent: 9, sales: 255 },
    { country: 'Other', code: 'GL', percent: 11, sales: 315 },
  ],
  wishlistHistory: [
    { date: 'Pzt', count: 13420 },
    { date: 'Sal', count: 13580 },
    { date: 'Çar', count: 13710 },
    { date: 'Per', count: 13890 },
    { date: 'Cum', count: 14020 },
    { date: 'Cmt', count: 14140 },
    { date: 'Paz', count: 14250 },
  ],
};

export async function fetchSteamMetrics(gameId: string): Promise<SteamMetrics> {
  // In a production backend, this queries the Steamworks Partner API
  // or SteamSpy / SteamDB public API endpoints.
  // For demo and local dev, we simulate real-time live data response:
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(ECHOPHOBIA_STEAM_METRICS);
    }, 400);
  });
}
