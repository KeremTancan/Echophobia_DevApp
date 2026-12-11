// src/services/steamService.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameInfo, GameStatus, PartnerIdentity, SteamworksStats } from '../types/models';

export interface SteamRegionStat {
  country: string;
  code: string;
  percent: number;
  sales: number;
}

export interface SteamLanguageStat {
  name: string;
  count: number;
  percent: number;
}

export interface SteamMetrics {
  appId: string;
  gameName: string;
  status: GameStatus;
  headerImage?: string;
  releaseDateText: string;
  isComingSoon: boolean;
  isFree: boolean;
  priceFormatted: string;
  isLivePartnerData: boolean;
  partnerKeyVerified: boolean;
  partnerApiMessage?: string;
  syncedAt: string;
  partnerDashboard?: SteamworksStats;
  ccu: {
    current: number;
    peak24h: number;
    allTimePeak: number;
  };
  wishlist: {
    total: number;
    totalAddsAllTime: number;
    totalDeletesAllTime: number;
    retentionPercent: number;
    dailyChange: number;
    weeklyChange: number;
    conversionRate: number;
    followersCount: number;
    isEstimated: boolean;
    totalAddsToday: number;
    totalDeletesToday: number;
    platforms: {
      windows: number;
      mac: number;
      linux: number;
    };
    languages: SteamLanguageStat[];
  };
  units: {
    lifetimeSteamUnits: number;
    lifetimeFreeLicenses: number;
    lifetimeTotalUnits: number;
    lifetimeUnitsReturned: number;
    todayComplimentaryUnits: number;
    todaySteamUnits: number;
    todayTotalUnits: number;
    last7DaysUnits: number;
    last30DaysUnits: number;
    packageId?: number;
    packageName?: string;
    keyRequestsCount: number;
  };
  sales: {
    unitsSold: number;
    grossRevenueUSD: number;
    netRevenueUSD: number;
    todayRevenueUSD: number;
    refundRate: number;
    averagePlaytimeHours: number;
  };
  demoStats?: {
    totalDownloads: number;
    demoToWishlistRate: number;
    avgDemoPlayMinutes: number;
    retentionRate: number;
    uniqueUsers: number;
    todayComplimentary: number;
  };
  reviews: {
    total: number;
    positivePercent: number;
    status: string;
    totalPositive: number;
    totalNegative: number;
  };
  regions: SteamRegionStat[];
  trendHistory: { label: string; count: number }[];
}

export interface SteamAppLookupInfo {
  appId: string;
  name: string;
  type: string;
  headerImage?: string;
  isComingSoon: boolean;
  releaseDate: string;
  isFree: boolean;
  genres: string;
  price: string;
  fullgameAppId?: string;
  fullgameName?: string;
}

export interface PartnerOwnershipVerification {
  verified: boolean;
  appInfo?: SteamAppLookupInfo;
  detectedStatus?: GameStatus;
  parentAppId?: string;
  partnerPackageId?: number;
  partnerIdentity?: PartnerIdentity;
  error?: string;
}

// ---------- YARDIMCI TARİH & PARALEL İŞLEME FONKSİYONLARI ----------

const DAY_LABELS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSlashDate(d: Date): string {
  return formatIsoDate(d).replace(/-/g, '/');
}

function normalizeSlashDate(raw: string): string {
  return raw.replace(/-/g, '/');
}

function getKeyTag(apiKey: string): string {
  const clean = apiKey.trim();
  return clean.slice(-8).toLowerCase();
}

/**
 * Steamworks API anahtarı biçim doğrulaması (en az 16, en fazla 64 alfanümerik karakter).
 */
export function isValidSteamApiKeyFormat(key?: string): boolean {
  if (!key) return false;
  return /^[A-Za-z0-9]{16,64}$/.test(key.trim());
}

/**
 * Çıkış yapıldığında veya API anahtarı değiştiğinde cihazdaki yerel Partner finansal/wishlist
 * önbelleklerini güvenli biçimde temizler.
 */
export async function clearPartnerLocalCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const partnerKeys = keys.filter(
      (k) =>
        k.startsWith('@steam_partner_sales_cache_') ||
        k.startsWith('@steam_wishlist_cache_')
    );
    if (partnerKeys.length > 0) {
      await AsyncStorage.multiRemove(partnerKeys);
    }
  } catch {
    // Temizleme hatası uygulamayı bloklamaz
  }
}

function getDayLabelFromIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  const d = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
  return DAY_LABELS_TR[idx] || '';
}

function enumerateIsoDates(startIso: string, endIso: string): string[] {
  const result: string[] = [];
  const startParts = startIso.split('-').map(Number);
  const endParts = endIso.split('-').map(Number);
  const curr = new Date(Date.UTC(startParts[0], (startParts[1] || 1) - 1, startParts[2] || 1));
  const end = new Date(Date.UTC(endParts[0], (endParts[1] || 1) - 1, endParts[2] || 1));

  while (curr <= end) {
    const y = curr.getUTCFullYear();
    const m = String(curr.getUTCMonth() + 1).padStart(2, '0');
    const day = String(curr.getUTCDate()).padStart(2, '0');
    result.push(`${y}-${m}-${day}`);
    curr.setUTCDate(curr.getUTCDate() + 1);
  }
  return result;
}

async function runInBatches<T, R>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(slice.map(worker));
    results.push(...batchResults);
  }
  return results;
}

// ---------- 1. VALVE PARTNER DETAILED SALES & PARTNER KİMLİK ÖNBELLEĞİ ----------

interface PackageDailyBucket {
  packageId: number;
  packageName: string;
  primaryAppId?: string;
  freeLicenses: number;
  steamUnits: number;
  returnedUnits: number;
  grossUsd: number;
  netUsd: number;
  keyRequestIds: number[];
  countries: Record<string, { name: string; count: number }>;
}

interface PartnerSalesCache {
  version: 3;
  highwatermark: string;
  partnerId?: string;
  partnerName?: string;
  packageNames: Record<string, string>;
  ownedAppIds: string[];
  countryNames: Record<string, string>;
  byDate: Record<string, Record<string, PackageDailyBucket>>;
}

function getPartnerSalesCacheKey(apiKey: string): string {
  return `@steam_partner_sales_cache_v3_${getKeyTag(apiKey)}`;
}

export interface PartnerSalesAggregated {
  success: boolean;
  partnerIdentity?: PartnerIdentity;
  packageId?: number;
  packageName?: string;
  lifetimeSteamUnits: number;
  lifetimeFreeLicenses: number;
  lifetimeTotalUnits: number;
  lifetimeUnitsReturned: number;
  lifetimeRevenueGross: number;
  lifetimeRevenueNet: number;
  todayComplimentaryUnits: number;
  todaySteamUnits: number;
  todayTotalUnits: number;
  todayTotalRevenue: number;
  last7DaysUnits: number;
  last30DaysUnits: number;
  keyRequestsCount: number;
  countries: SteamRegionStat[];
  trendHistory: { label: string; count: number }[];
  error?: string;
}

async function fetchSingleDateDetailedSales(
  apiKey: string,
  slashDate: string
): Promise<{
  buckets: Record<string, PackageDailyBucket>;
  packageNames: Record<string, string>;
  ownedAppIds: string[];
  countryNames: Record<string, string>;
  partnerId?: string;
  partnerName?: string;
} | null> {
  const buckets: Record<string, PackageDailyBucket> = {};
  const packageNames: Record<string, string> = {};
  const ownedAppIds = new Set<string>();
  const countryNames: Record<string, string> = {};
  let partnerId: string | undefined;
  let partnerName: string | undefined;

  let highwatermarkId = '0';
  let safetyLoops = 0;

  while (safetyLoops < 15) {
    safetyLoops += 1;
    try {
      const url = `https://partner.steam-api.com/IPartnerFinancialsService/GetDetailedSales/v001/?key=${encodeURIComponent(
        apiKey
      )}&date=${encodeURIComponent(slashDate)}&highwatermark_id=${encodeURIComponent(highwatermarkId)}`;
      const res = await fetch(url);
      if (!res.ok) {
        return safetyLoops === 1
          ? null
          : {
              buckets,
              packageNames,
              ownedAppIds: Array.from(ownedAppIds),
              countryNames,
              partnerId,
              partnerName,
            };
      }

      const json = await res.json();
      const resp = json?.response;
      if (!resp) break;

      if (Array.isArray(resp.partner_info) && resp.partner_info.length > 0) {
        const firstPartner = resp.partner_info[0];
        if (firstPartner?.partnerid) partnerId = String(firstPartner.partnerid);
        if (firstPartner?.partner_name) partnerName = String(firstPartner.partner_name);
      }

      if (Array.isArray(resp.package_info)) {
        resp.package_info.forEach((p: any) => {
          if (p.packageid && p.package_name) {
            packageNames[String(p.packageid)] = String(p.package_name);
          }
        });
      }

      if (Array.isArray(resp.app_info)) {
        resp.app_info.forEach((a: any) => {
          if (a.appid && Number(a.appid) > 0) {
            ownedAppIds.add(String(a.appid));
          }
        });
      }

      if (Array.isArray(resp.country_info)) {
        resp.country_info.forEach((c: any) => {
          if (c.country_code) {
            countryNames[String(c.country_code)] = String(c.country_name || c.country_code);
          }
        });
      }

      const rows = Array.isArray(resp.results) ? resp.results : [];
      for (const row of rows) {
        const pkgId = Number(row.packageid || 0);
        const appId = row.primary_appid && Number(row.primary_appid) > 0 ? String(row.primary_appid) : undefined;
        if (appId) ownedAppIds.add(appId);
        if (!partnerId && row.partnerid) partnerId = String(row.partnerid);

        const key = pkgId > 0 ? `pkg_${pkgId}` : appId ? `app_${appId}` : 'pkg_0';

        if (!buckets[key]) {
          buckets[key] = {
            packageId: pkgId,
            packageName: packageNames[String(pkgId)] || (pkgId > 0 ? `Paket ${pkgId}` : 'Genel'),
            primaryAppId: appId,
            freeLicenses: 0,
            steamUnits: 0,
            returnedUnits: 0,
            grossUsd: 0,
            netUsd: 0,
            keyRequestIds: [],
            countries: {},
          };
        }

        const b = buckets[key];
        if (!b.primaryAppId && appId) b.primaryAppId = appId;
        if (pkgId > 0 && packageNames[String(pkgId)]) {
          b.packageName = packageNames[String(pkgId)];
        }

        const activated = Number(row.gross_units_activated || 0);
        const sold = Number(row.gross_units_sold || 0);
        const returned = Math.abs(Number(row.gross_units_returned || 0));
        const grossUsd = Number(row.gross_sales_usd || 0);
        const netUsd = Number(row.net_sales_usd || 0);
        const keyReqId = Number(row.key_request_id || 0);

        b.freeLicenses += activated;
        b.steamUnits += sold;
        b.returnedUnits += returned;
        b.grossUsd += grossUsd;
        b.netUsd += netUsd;

        if (keyReqId > 0 && !b.keyRequestIds.includes(keyReqId)) {
          b.keyRequestIds.push(keyReqId);
        }

        const cCode = row.country_code ? String(row.country_code) : '';
        const unitWeight = activated + sold;
        if (cCode && unitWeight > 0) {
          if (!b.countries[cCode]) {
            b.countries[cCode] = {
              name: countryNames[cCode] || cCode,
              count: 0,
            };
          }
          b.countries[cCode].count += unitWeight;
        }
      }

      const maxId = resp.max_id ? String(resp.max_id) : '';
      if (rows.length < 1000 || !maxId || maxId === highwatermarkId) {
        break;
      }
      highwatermarkId = maxId;
    } catch {
      break;
    }
  }

  return {
    buckets,
    packageNames,
    ownedAppIds: Array.from(ownedAppIds),
    countryNames,
    partnerId,
    partnerName,
  };
}

/**
 * Partner hesabının satış/lisans önbelleğini artımlı olarak Valve'dan günceller.
 */
async function syncPartnerSalesCache(apiKey: string): Promise<{
  success: boolean;
  cache: PartnerSalesCache;
  error?: string;
}> {
  const cleanKey = apiKey.trim();
  const storageKey = getPartnerSalesCacheKey(cleanKey);

  let cache: PartnerSalesCache = {
    version: 3,
    highwatermark: '0',
    packageNames: {},
    ownedAppIds: [],
    countryNames: {},
    byDate: {},
  };

  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as PartnerSalesCache;
      if (parsed && parsed.version === 3 && parsed.byDate) {
        cache = parsed;
      }
    }
  } catch {}

  const datesToFetchSet = new Set<string>();
  const todaySlash = formatSlashDate(new Date());
  datesToFetchSet.add(todaySlash);

  try {
    const changedRes = await fetch(
      `https://partner.steam-api.com/IPartnerFinancialsService/GetChangedDatesForPartner/v001/?key=${encodeURIComponent(
        cleanKey
      )}&highwatermark=${encodeURIComponent(cache.highwatermark || '0')}`
    );

    if (changedRes.status === 403 || changedRes.status === 401) {
      return {
        success: false,
        cache,
        error: 'Valve 403 Yetkisiz: Steamworks Finansal API Grubu anahtarı geçersiz veya yetkisiz.',
      };
    }

    if (!changedRes.ok) {
      return {
        success: false,
        cache,
        error: `Steamworks Partner API yanıt hatası (HTTP ${changedRes.status}).`,
      };
    }

    const changedJson = await changedRes.json();
    const dates: string[] = Array.isArray(changedJson?.response?.dates)
      ? changedJson.response.dates
      : [];
    dates.forEach((d) => datesToFetchSet.add(normalizeSlashDate(d)));

    if (changedJson?.response?.result_highwatermark) {
      cache.highwatermark = String(changedJson.response.result_highwatermark);
    }
  } catch {
    return {
      success: false,
      cache,
      error: 'Steamworks Partner sunucusuna bağlanılamadı.',
    };
  }

  const datesToFetch = Array.from(datesToFetchSet);
  if (datesToFetch.length > 0) {
    const ownedSet = new Set<string>(cache.ownedAppIds || []);
    const fetched = await runInBatches(datesToFetch, 8, async (dStr) => {
      const data = await fetchSingleDateDetailedSales(cleanKey, dStr);
      return { dStr, data };
    });

    for (const item of fetched) {
      if (item.data) {
        cache.byDate[item.dStr] = item.data.buckets;
        Object.assign(cache.packageNames, item.data.packageNames);
        Object.assign(cache.countryNames, item.data.countryNames);
        item.data.ownedAppIds.forEach((id) => ownedSet.add(id));
        if (item.data.partnerId) cache.partnerId = item.data.partnerId;
        if (item.data.partnerName) cache.partnerName = item.data.partnerName;
      }
    }

    cache.ownedAppIds = Array.from(ownedSet);
    AsyncStorage.setItem(storageKey, JSON.stringify(cache)).catch(() => {});
  }

  return { success: true, cache };
}

/**
 * Sıkı eşleştirme: Yalnızca doğrulanmış paket ID, exact primary_appid veya birebir paket adı eşleşmesi.
 * Başka bir oyunun verisinin karışmasını kesin olarak engeller.
 */
function doesBucketMatchGame(
  bucket: PackageDailyBucket,
  game: GameInfo,
  allPackageNames: Record<string, string>
): boolean {
  if (game.partnerPackageId && bucket.packageId === game.partnerPackageId) {
    return true;
  }

  if (bucket.primaryAppId && game.steamAppId && bucket.primaryAppId === game.steamAppId) {
    return true;
  }

  const pkgName = (allPackageNames[String(bucket.packageId)] || bucket.packageName || '')
    .toLowerCase()
    .trim();
  const gameName = (game.name || '').toLowerCase().trim();

  if (pkgName && gameName && pkgName === gameName) {
    return true;
  }

  return false;
}

export async function fetchPartnerDetailedSalesForGame(
  apiKey: string,
  game: GameInfo
): Promise<PartnerSalesAggregated> {
  if (!apiKey || apiKey.trim().length < 16) {
    return {
      success: false,
      lifetimeSteamUnits: 0,
      lifetimeFreeLicenses: 0,
      lifetimeTotalUnits: 0,
      lifetimeUnitsReturned: 0,
      lifetimeRevenueGross: 0,
      lifetimeRevenueNet: 0,
      todayComplimentaryUnits: 0,
      todaySteamUnits: 0,
      todayTotalUnits: 0,
      todayTotalRevenue: 0,
      last7DaysUnits: 0,
      last30DaysUnits: 0,
      keyRequestsCount: 0,
      countries: [],
      trendHistory: [],
      error: 'Geçersiz API Anahtarı',
    };
  }

  const syncResult = await syncPartnerSalesCache(apiKey);
  if (!syncResult.success) {
    return {
      success: false,
      lifetimeSteamUnits: 0,
      lifetimeFreeLicenses: 0,
      lifetimeTotalUnits: 0,
      lifetimeUnitsReturned: 0,
      lifetimeRevenueGross: 0,
      lifetimeRevenueNet: 0,
      todayComplimentaryUnits: 0,
      todaySteamUnits: 0,
      todayTotalUnits: 0,
      todayTotalRevenue: 0,
      last7DaysUnits: 0,
      last30DaysUnits: 0,
      keyRequestsCount: 0,
      countries: [],
      trendHistory: [],
      error: syncResult.error,
    };
  }

  const { cache } = syncResult;

  let lifetimeSteamUnits = 0;
  let lifetimeFreeLicenses = 0;
  let lifetimeUnitsReturned = 0;
  let lifetimeRevenueGross = 0;
  let lifetimeRevenueNet = 0;
  let todayComplimentaryUnits = 0;
  let todaySteamUnits = 0;
  let todayTotalRevenue = 0;
  let last7DaysUnits = 0;
  let last30DaysUnits = 0;
  let matchedPackageId: number | undefined;
  let matchedPackageName: string | undefined;
  const keyReqSet = new Set<number>();
  const countryTotals: Record<string, { name: string; count: number }> = {};
  const dailyUnitsMap: Record<string, number> = {};

  const now = new Date();
  const todaySlash = formatSlashDate(now);
  const d7 = new Date(now);
  d7.setDate(d7.getDate() - 6);
  const cutoff7 = formatSlashDate(d7);

  const d30 = new Date(now);
  d30.setDate(d30.getDate() - 29);
  const cutoff30 = formatSlashDate(d30);

  for (const [dateKey, pkgBuckets] of Object.entries(cache.byDate)) {
    for (const bucket of Object.values(pkgBuckets)) {
      if (!doesBucketMatchGame(bucket, game, cache.packageNames)) continue;

      if (bucket.packageId > 0) {
        matchedPackageId = bucket.packageId;
        matchedPackageName = cache.packageNames[String(bucket.packageId)] || bucket.packageName;
      }

      const dayUnits = bucket.freeLicenses + bucket.steamUnits;
      lifetimeFreeLicenses += bucket.freeLicenses;
      lifetimeSteamUnits += bucket.steamUnits;
      lifetimeUnitsReturned += bucket.returnedUnits;
      lifetimeRevenueGross += bucket.grossUsd;
      lifetimeRevenueNet += bucket.netUsd;

      bucket.keyRequestIds.forEach((kr) => keyReqSet.add(kr));

      dailyUnitsMap[dateKey] = (dailyUnitsMap[dateKey] || 0) + dayUnits;

      if (dateKey === todaySlash) {
        todayComplimentaryUnits += bucket.freeLicenses;
        todaySteamUnits += bucket.steamUnits;
        todayTotalRevenue += bucket.netUsd;
      }
      if (dateKey >= cutoff7) {
        last7DaysUnits += dayUnits;
      }
      if (dateKey >= cutoff30) {
        last30DaysUnits += dayUnits;
      }

      for (const [code, cVal] of Object.entries(bucket.countries)) {
        if (!countryTotals[code]) {
          countryTotals[code] = {
            name: cache.countryNames[code] || cVal.name || code,
            count: 0,
          };
        }
        countryTotals[code].count += cVal.count;
      }
    }
  }

  const lifetimeTotalUnits = lifetimeSteamUnits + lifetimeFreeLicenses;
  const countryTotalSum = Math.max(
    1,
    Object.values(countryTotals).reduce((acc, c) => acc + c.count, 0)
  );

  const countries: SteamRegionStat[] = Object.entries(countryTotals)
    .filter(([, v]) => v.count > 0)
    .map(([code, v]) => ({
      code,
      country: v.name,
      sales: v.count,
      percent: Math.round((v.count / countryTotalSum) * 100),
    }))
    .sort((a, b) => b.sales - a.sales);

  const trendHistory: { label: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - i);
    const iso = formatIsoDate(dt);
    const slash = formatSlashDate(dt);
    trendHistory.push({
      label: getDayLabelFromIso(iso),
      count: dailyUnitsMap[slash] || 0,
    });
  }

  const partnerIdentity: PartnerIdentity | undefined = cache.partnerId
    ? {
        partnerId: cache.partnerId,
        partnerName: cache.partnerName || `Partner #${cache.partnerId}`,
        verifiedAt: new Date().toISOString(),
      }
    : undefined;

  return {
    success: true,
    partnerIdentity,
    packageId: matchedPackageId,
    packageName: matchedPackageName,
    lifetimeSteamUnits,
    lifetimeFreeLicenses,
    lifetimeTotalUnits,
    lifetimeUnitsReturned,
    lifetimeRevenueGross: Math.round(lifetimeRevenueGross * 100) / 100,
    lifetimeRevenueNet: Math.round(lifetimeRevenueNet * 100) / 100,
    todayComplimentaryUnits,
    todaySteamUnits,
    todayTotalUnits: todayComplimentaryUnits + todaySteamUnits,
    todayTotalRevenue: Math.round(todayTotalRevenue * 100) / 100,
    last7DaysUnits,
    last30DaysUnits,
    keyRequestsCount: keyReqSet.size,
    countries,
    trendHistory,
  };
}

// ---------- 2. VALVE PARTNER WISHLIST REPORTING (TAMAMEN CANLI, SIFIR SABİT BASELINE) ----------

interface DailyWishlistRecord {
  adds: number;
  deletes: number;
  purchases: number;
  gifts: number;
  windows: number;
  mac: number;
  linux: number;
  countries: Record<string, { name: string; adds: number; deletes: number }>;
  languages: Record<string, { name: string; adds: number; deletes: number }>;
}

interface WishlistDailyCache {
  version: 2;
  appId: string;
  minDate?: string;
  completedDays: Record<string, DailyWishlistRecord>;
}

function parseWishlistDayResponse(json: any): {
  hasPartnerData: boolean;
  record: DailyWishlistRecord;
  minDate?: string;
} {
  const resp = json?.response || {};
  const hasPartnerData = Boolean(resp.app_min_date || resp.wishlist_summary);
  const ws = resp.wishlist_summary || {};
  const countries: Record<string, { name: string; adds: number; deletes: number }> = {};
  const languages: Record<string, { name: string; adds: number; deletes: number }> = {};

  if (Array.isArray(resp.country_summary)) {
    for (const cs of resp.country_summary) {
      if (!cs.country_code) continue;
      countries[String(cs.country_code)] = {
        name: String(cs.country_name || cs.country_code),
        adds: Number(cs.summary_actions?.wishlist_adds || 0),
        deletes: Number(cs.summary_actions?.wishlist_deletes || 0),
      };
    }
  }

  if (Array.isArray(resp.language_summary)) {
    for (const ls of resp.language_summary) {
      const lName = String(ls.language_name || ls.language || '');
      if (!lName) continue;
      languages[lName] = {
        name: lName,
        adds: Number(ls.summary_actions?.wishlist_adds || 0),
        deletes: Number(ls.summary_actions?.wishlist_deletes || 0),
      };
    }
  }

  return {
    hasPartnerData,
    minDate: resp.app_min_date ? String(resp.app_min_date) : undefined,
    record: {
      adds: Number(ws.wishlist_adds || 0),
      deletes: Number(ws.wishlist_deletes || 0),
      purchases: Number(ws.wishlist_purchases || 0),
      gifts: Number(ws.wishlist_gifts || 0),
      windows: Number(ws.wishlist_adds_windows || 0),
      mac: Number(ws.wishlist_adds_mac || 0),
      linux: Number(ws.wishlist_adds_linux || 0),
      countries,
      languages,
    },
  };
}

export async function fetchLiveWishlistReporting(
  apiKey: string,
  appId: string,
  days = 7
): Promise<{
  success: boolean;
  totalWishlists?: number;
  totalAddsAllTime?: number;
  totalDeletesAllTime?: number;
  latestDayAdds?: number;
  latestDayDeletes?: number;
  weeklyAdds?: number;
  weeklyDeletes?: number;
  platforms?: { windows: number; mac: number; linux: number };
  languages?: SteamLanguageStat[];
  history?: { label: string; count: number }[];
  countries?: SteamRegionStat[];
  error?: string;
}> {
  if (!apiKey || apiKey.trim().length < 16 || !appId || !appId.trim()) {
    return { success: false, error: 'Geçersiz API Anahtarı veya AppID' };
  }

  const cleanKey = apiKey.trim();
  const targetAppId = appId.trim();
  const cacheKey = `@steam_wishlist_cache_v3_${getKeyTag(cleanKey)}_${targetAppId}`;

  const now = new Date();
  const todayStr = formatIsoDate(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatIsoDate(yesterday);

  let cache: WishlistDailyCache = {
    version: 2,
    appId: targetAppId,
    completedDays: {},
  };
  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as WishlistDailyCache;
      if (parsed && parsed.version === 2 && parsed.completedDays) {
        cache = parsed;
      }
    }
  } catch {}

  let todayRecord: DailyWishlistRecord = {
    adds: 0,
    deletes: 0,
    purchases: 0,
    gifts: 0,
    windows: 0,
    mac: 0,
    linux: 0,
    countries: {},
    languages: {},
  };

  try {
    const todayRes = await fetch(
      `https://partner.steam-api.com/IPartnerFinancialsService/GetAppWishlistReporting/v001/?key=${encodeURIComponent(
        cleanKey
      )}&appid=${encodeURIComponent(targetAppId)}&date=${todayStr}`
    );

    if (todayRes.status === 403 || todayRes.status === 401) {
      return {
        success: false,
        error:
          'Valve 403: Bu anahtar IPartnerFinancialsService yetkisine sahip değil (Finansal API Grubu anahtarı gereklidir).',
      };
    }

    if (todayRes.ok) {
      const todayJson = await todayRes.json();
      const parsed = parseWishlistDayResponse(todayJson);
      if (!parsed.hasPartnerData) {
        return {
          success: false,
          error: 'Bu AppID için bağlı Partner hesabında wishlist verisi bulunamadı.',
        };
      }
      todayRecord = parsed.record;
      if (parsed.minDate) {
        cache.minDate = parsed.minDate;
      }
    }
  } catch {
    return { success: false, error: 'Valve Wishlist API bağlantısı kurulamadı.' };
  }

  if (cache.minDate && cache.minDate <= yesterdayStr) {
    const allPastDates = enumerateIsoDates(cache.minDate, yesterdayStr);
    const missingDates = allPastDates.filter(
      (d) => !cache.completedDays[d] || d === yesterdayStr
    );

    if (missingDates.length > 0) {
      const fetchedDays = await runInBatches(missingDates, 12, async (dStr) => {
        try {
          const r = await fetch(
            `https://partner.steam-api.com/IPartnerFinancialsService/GetAppWishlistReporting/v001/?key=${encodeURIComponent(
              cleanKey
            )}&appid=${encodeURIComponent(targetAppId)}&date=${dStr}`
          );
          if (r.ok) {
            const j = await r.json();
            return { dStr, parsed: parseWishlistDayResponse(j) };
          }
        } catch {}
        return { dStr, parsed: null };
      });

      for (const item of fetchedDays) {
        if (item.parsed) {
          cache.completedDays[item.dStr] = item.parsed.record;
        }
      }

      AsyncStorage.setItem(cacheKey, JSON.stringify(cache)).catch(() => {});
    }
  }

  let totalAddsAllTime = 0;
  let totalDeletesAllTime = 0;
  let totalPurchasesAllTime = 0;
  let totalWindows = 0;
  let totalMac = 0;
  let totalLinux = 0;
  const countryMap: Record<string, { name: string; adds: number; deletes: number }> = {};
  const languageMap: Record<string, { name: string; adds: number; deletes: number }> = {};

  const accumulateRecord = (rec: DailyWishlistRecord) => {
    totalAddsAllTime += rec.adds;
    totalDeletesAllTime += rec.deletes;
    totalPurchasesAllTime += rec.purchases;
    totalWindows += rec.windows;
    totalMac += rec.mac;
    totalLinux += rec.linux;

    for (const [code, c] of Object.entries(rec.countries)) {
      if (!countryMap[code]) {
        countryMap[code] = { name: c.name, adds: 0, deletes: 0 };
      }
      countryMap[code].adds += c.adds;
      countryMap[code].deletes += c.deletes;
    }

    for (const [langKey, l] of Object.entries(rec.languages)) {
      if (!languageMap[langKey]) {
        languageMap[langKey] = { name: l.name, adds: 0, deletes: 0 };
      }
      languageMap[langKey].adds += l.adds;
      languageMap[langKey].deletes += l.deletes;
    }
  };

  for (const [dStr, rec] of Object.entries(cache.completedDays)) {
    if (dStr < todayStr) {
      accumulateRecord(rec);
    }
  }
  accumulateRecord(todayRecord);

  const liveOutstandingWishlists = Math.max(
    0,
    totalAddsAllTime - totalDeletesAllTime - totalPurchasesAllTime
  );

  const countryList: SteamRegionStat[] = Object.entries(countryMap)
    .map(([code, c]) => {
      const current = Math.max(0, c.adds - c.deletes);
      return {
        code,
        country: c.name,
        sales: current,
        percent: Math.round((current / Math.max(1, liveOutstandingWishlists)) * 100),
      };
    })
    .filter((c) => c.sales > 0)
    .sort((a, b) => b.sales - a.sales);

  const languageTotal = Math.max(
    1,
    Object.values(languageMap).reduce((sum, l) => sum + Math.max(0, l.adds - l.deletes), 0)
  );
  const languageList: SteamLanguageStat[] = Object.values(languageMap)
    .map((l) => {
      const net = Math.max(0, l.adds - l.deletes);
      return {
        name: l.name.charAt(0).toUpperCase() + l.name.slice(1),
        count: net,
        percent: Math.round((net / languageTotal) * 100),
      };
    })
    .filter((l) => l.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const history: { label: string; count: number }[] = [];
  let weeklyAdds = 0;
  let weeklyDeletes = 0;

  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - i);
    const iso = formatIsoDate(dt);
    const rec = iso === todayStr ? todayRecord : cache.completedDays[iso];
    const adds = rec?.adds || 0;
    const dels = rec?.deletes || 0;
    weeklyAdds += adds;
    weeklyDeletes += dels;
    history.push({
      label: getDayLabelFromIso(iso),
      count: Math.max(0, adds - dels),
    });
  }

  return {
    success: true,
    totalWishlists: liveOutstandingWishlists,
    totalAddsAllTime,
    totalDeletesAllTime,
    latestDayAdds: todayRecord.adds,
    latestDayDeletes: todayRecord.deletes,
    weeklyAdds,
    weeklyDeletes,
    platforms: { windows: totalWindows, mac: totalMac, linux: totalLinux },
    languages: languageList,
    history,
    countries: countryList,
  };
}

// ---------- 3. PARTNER API ANAHTARI & SIKI SAHİPLİK DOĞRULAMA ----------

/**
 * Steamworks Partner Finansal API anahtarını doğrular ve ilgili şirketin Partner ID / Adı bilgisini çeker.
 */
export async function testSteamworksApiKey(key: string): Promise<{
  success: boolean;
  message: string;
  isFinancialKey?: boolean;
  partnerIdentity?: PartnerIdentity;
}> {
  if (!isValidSteamApiKeyFormat(key)) {
    return {
      success: false,
      message:
        'Geçersiz anahtar biçimi: Steamworks Financial Web API Key yalnızca harf ve rakamlardan oluşan 16-64 karakter olmalıdır.',
    };
  }

  const cleanKey = key.trim();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(
      `https://partner.steam-api.com/IPartnerFinancialsService/GetChangedDatesForPartner/v001/?key=${encodeURIComponent(
        cleanKey
      )}&highwatermark=0`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (resp.status === 403 || resp.status === 401) {
      return {
        success: false,
        isFinancialKey: false,
        message:
          'Valve 403 Yetkisiz: Bu anahtar Steamworks Finansal API Grubu yetkisine sahip değil. partner.steamgames.com > Manage Groups bölümünden Finansal API anahtarı oluşturun.',
      };
    }

    if (!resp.ok) {
      return {
        success: false,
        message: `Steamworks sunucusu hata döndürdü (HTTP ${resp.status}).`,
      };
    }

    const json = await resp.json();
    const dates: string[] = Array.isArray(json?.response?.dates) ? json.response.dates : [];
    let partnerIdentity: PartnerIdentity | undefined;

    // Son aktif tarihten gerçek Partner ID ve Partner Adını çek
    if (dates.length > 0) {
      const latestDate = normalizeSlashDate(dates[dates.length - 1]);
      const sample = await fetchSingleDateDetailedSales(cleanKey, latestDate);
      if (sample?.partnerId) {
        partnerIdentity = {
          partnerId: sample.partnerId,
          partnerName: sample.partnerName || `Partner #${sample.partnerId}`,
          verifiedAt: new Date().toISOString(),
        };
      }
    }

    return {
      success: true,
      isFinancialKey: true,
      partnerIdentity,
      message: partnerIdentity
        ? `Steamworks Partner doğrulandı: ${partnerIdentity.partnerName} (Partner ID: ${partnerIdentity.partnerId})`
        : 'Steamworks Partner Finansal API erişimi doğrulandı.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Bağlantı hatası: ${err?.message || 'Valve sunucusuna erişilemedi.'}`,
    };
  }
}

/**
 * Steam Mağazasından AppID temel bilgilerini (ad, tür, kapak, demo ise bağlı ana oyun AppID'si) çeker.
 */
export async function lookupSteamAppInfo(appId: string): Promise<SteamAppLookupInfo | null> {
  if (!appId || !/^\d+$/.test(appId.trim())) return null;
  const cleanId = appId.trim();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(cleanId)}&l=turkish`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (resp.ok) {
      const json = await resp.json();
      const app = json?.[cleanId];
      if (app && app.success && app.data) {
        const d = app.data;
        const genreList = Array.isArray(d.genres)
          ? d.genres.map((g: any) => g.description).join(', ')
          : 'Bağımsız Yapım';

        return {
          appId: cleanId,
          name: d.name || `App ${cleanId}`,
          type: String(d.type || 'game').toLowerCase(),
          headerImage: d.header_image || undefined,
          isComingSoon: d.release_date?.coming_soon ?? false,
          releaseDate: d.release_date?.date || 'Belirtilmedi',
          isFree: Boolean(d.is_free),
          genres: genreList,
          price: d.price_overview?.final_formatted || (d.is_free ? 'Ücretsiz' : 'Yakında'),
          fullgameAppId: d.fullgame?.appid ? String(d.fullgame.appid) : undefined,
          fullgameName: d.fullgame?.name ? String(d.fullgame.name) : undefined,
        };
      }
    }
  } catch {
    // Mağaza detay sorgusu başarısız olursa sessizce null dön
  }
  return null;
}

async function checkDirectPartnerWishlistOwnership(apiKey: string, appId: string): Promise<boolean> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dateStr = formatIsoDate(yesterday);

  try {
    const resp = await fetch(
      `https://partner.steam-api.com/IPartnerFinancialsService/GetAppWishlistReporting/v001/?key=${encodeURIComponent(
        apiKey.trim()
      )}&appid=${encodeURIComponent(appId.trim())}&date=${dateStr}`
    );
    if (!resp.ok) return false;
    const json = await resp.json();
    return Boolean(json?.response?.app_min_date || json?.response?.wishlist_summary);
  } catch {
    return false;
  }
}

/**
 * SIKI SAHİPLİK DOĞRULAMASI:
 * Girilen AppID'nin bağlı Steamworks Partner API anahtarına GERÇEKTEN ait olup olmadığını
 * 3 katmanda Valve sunucularından doğrular. Başkasına ait veya rastgele AppID'leri kesin olarak reddeder.
 */
export async function verifyPartnerAppOwnership(
  apiKey: string,
  rawAppId: string
): Promise<PartnerOwnershipVerification> {
  const cleanKey = apiKey.trim();
  const cleanAppId = rawAppId.trim();

  if (!isValidSteamApiKeyFormat(cleanKey)) {
    return {
      verified: false,
      error:
        'Oyun ekleyebilmek için önce Araçlar sekmesinden geçerli Steamworks Partner Finansal API Anahtarınızı bağlamalısınız.',
    };
  }

  if (!/^\d{3,10}$/.test(cleanAppId)) {
    return {
      verified: false,
      error: 'Geçerli bir sayısal Steam AppID girin.',
    };
  }

  // 1. Steam Mağazasından AppID kaydını doğrula
  const appInfo = await lookupSteamAppInfo(cleanAppId);
  if (!appInfo) {
    return {
      verified: false,
      error: 'Bu AppID Steam üzerinde bulunamadı. Geçerli ve aktif bir Steam AppID girin.',
    };
  }

  // 2. Partner satış/paket listesini ve doğrudan wishlist sahipliğini paralel kontrol et
  const [directOwned, parentOwned, salesSync] = await Promise.all([
    checkDirectPartnerWishlistOwnership(cleanKey, cleanAppId),
    appInfo.fullgameAppId
      ? checkDirectPartnerWishlistOwnership(cleanKey, appInfo.fullgameAppId)
      : Promise.resolve(false),
    syncPartnerSalesCache(cleanKey),
  ]);

  if (!salesSync.success) {
    return {
      verified: false,
      error: salesSync.error || 'Steamworks Partner anahtarınız doğrulanamadı.',
    };
  }

  const { cache } = salesSync;
  const partnerIdentity: PartnerIdentity | undefined = cache.partnerId
    ? {
        partnerId: cache.partnerId,
        partnerName: cache.partnerName || `Partner #${cache.partnerId}`,
        verifiedAt: new Date().toISOString(),
      }
    : undefined;

  // Paket adı eşleşmesi (Playtest / Demo paketleri için)
  const normalizedName = appInfo.name.toLowerCase().trim();
  let matchedPackageId: number | undefined;

  for (const [pkgIdStr, pkgName] of Object.entries(cache.packageNames)) {
    if (pkgName.toLowerCase().trim() === normalizedName) {
      matchedPackageId = Number(pkgIdStr);
      break;
    }
  }

  const inOwnedApps = cache.ownedAppIds.includes(cleanAppId);

  const isOwned = directOwned || parentOwned || inOwnedApps || Boolean(matchedPackageId);

  if (!isOwned) {
    return {
      verified: false,
      appInfo,
      error: `"${appInfo.name}" (${cleanAppId}) bağlı Steamworks Partner hesabınıza ait değil. Başka geliştiricilerin oyunları eklenemez.`,
    };
  }

  // Oyun türünü otomatik belirle
  const lowerName = appInfo.name.toLowerCase();
  let detectedStatus: GameStatus = 'released';
  if (lowerName.includes('playtest')) {
    detectedStatus = 'playtest';
  } else if (appInfo.type === 'demo' || lowerName.includes('demo')) {
    detectedStatus = 'demo';
  } else if (appInfo.isComingSoon) {
    detectedStatus = 'unreleased';
  }

  return {
    verified: true,
    appInfo,
    detectedStatus,
    parentAppId: appInfo.fullgameAppId,
    partnerPackageId: matchedPackageId,
    partnerIdentity,
  };
}

// ---------- 4. ANA CANLI VERİ TOPLAYICI (HER OYUN TÜRÜ İÇİN TAM VE GERÇEK VERİ) ----------

export async function fetchSteamMetrics(game: GameInfo, apiKey?: string): Promise<SteamMetrics> {
  const appId = game.steamAppId;
  const isDemo = game.status === 'demo';
  const isPlaytest = game.status === 'playtest';
  const isUnreleased = game.status === 'unreleased';

  let liveCCU = 0;
  let liveFollowers = 0;
  let reviewSummary = {
    total: 0,
    positivePercent: 0,
    status: 'Henüz İnceleme Yok',
    totalPositive: 0,
    totalNegative: 0,
  };
  let storeDetails: any = null;

  if (appId) {
    await Promise.all([
      (async () => {
        try {
          const ccuUrl = apiKey
            ? `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?key=${encodeURIComponent(
                apiKey.trim()
              )}&appid=${encodeURIComponent(appId)}`
            : `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${encodeURIComponent(
                appId
              )}`;
          const ccuRes = await fetch(ccuUrl);
          if (ccuRes.ok) {
            const ccuData = await ccuRes.json();
            if (ccuData?.response?.result === 1) {
              liveCCU = Number(ccuData.response.player_count || 0);
            }
          }
        } catch {}
      })(),
      (async () => {
        try {
          const revRes = await fetch(
            `https://store.steampowered.com/appreviews/${encodeURIComponent(appId)}?json=1&language=all`
          );
          if (revRes.ok) {
            const revData = await revRes.json();
            const qs = revData?.query_summary;
            if (qs) {
              const total = Number(qs.total_reviews || 0);
              const pos = Number(qs.total_positive || 0);
              const neg = Number(qs.total_negative || 0);
              reviewSummary = {
                total,
                positivePercent: total > 0 ? Math.round((pos / total) * 100) : 0,
                status: qs.review_score_desc || (total === 0 ? 'Henüz İnceleme Yok' : 'Olumlu'),
                totalPositive: pos,
                totalNegative: neg,
              };
            }
          }
        } catch {}
      })(),
      (async () => {
        try {
          const commRes = await fetch(
            `https://steamcommunity.com/games/${encodeURIComponent(appId)}/memberslistxml/?xml=1`
          );
          if (commRes.ok) {
            const xml = await commRes.text();
            const match = xml.match(/<memberCount>(\d+)<\/memberCount>/);
            if (match && match[1]) {
              liveFollowers = parseInt(match[1], 10);
            }
          }
        } catch {}
      })(),
      (async () => {
        try {
          const storeRes = await fetch(
            `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(appId)}&l=turkish`
          );
          if (storeRes.ok) {
            const sJson = await storeRes.json();
            if (sJson?.[appId]?.success) {
              storeDetails = sJson[appId].data;
            }
          }
        } catch {}
      })(),
    ]);
  }

  let isLivePartnerData = false;
  let partnerApiMessage: string | undefined;

  let wishlistTotal = 0;
  let totalAddsAllTime = 0;
  let totalDeletesAllTime = 0;
  let liveDailyAdds = 0;
  let liveDailyDeletes = 0;
  let liveWeeklyAdds = 0;
  let liveWeeklyDeletes = 0;
  let wishlistPlatforms = { windows: 0, mac: 0, linux: 0 };
  let wishlistLanguages: SteamLanguageStat[] = [];
  let wishlistHistory: { label: string; count: number }[] = [];
  let wishlistCountries: SteamRegionStat[] = [];

  let salesData: PartnerSalesAggregated | null = null;

  // Demo ise bağlı ana oyunun AppID'sini dinamik olarak Store verisinden veya kayıtlı parentAppId'den al
  const resolvedParentAppId =
    game.parentAppId || (storeDetails?.fullgame?.appid ? String(storeDetails.fullgame.appid) : undefined);

  if (apiKey && apiKey.trim().length >= 16) {
    const cleanKey = apiKey.trim();
    const targetWishlistAppId = isDemo ? resolvedParentAppId : !isPlaytest ? appId : undefined;

    const [wishlistRes, detailedSalesRes] = await Promise.all([
      targetWishlistAppId
        ? fetchLiveWishlistReporting(cleanKey, targetWishlistAppId, 7)
        : Promise.resolve(null),
      fetchPartnerDetailedSalesForGame(cleanKey, game),
    ]);

    if (wishlistRes?.success) {
      isLivePartnerData = true;
      wishlistTotal = wishlistRes.totalWishlists || 0;
      totalAddsAllTime = wishlistRes.totalAddsAllTime || 0;
      totalDeletesAllTime = wishlistRes.totalDeletesAllTime || 0;
      liveDailyAdds = wishlistRes.latestDayAdds || 0;
      liveDailyDeletes = wishlistRes.latestDayDeletes || 0;
      liveWeeklyAdds = wishlistRes.weeklyAdds || 0;
      liveWeeklyDeletes = wishlistRes.weeklyDeletes || 0;
      wishlistPlatforms = wishlistRes.platforms || { windows: 0, mac: 0, linux: 0 };
      wishlistLanguages = wishlistRes.languages || [];
      wishlistHistory = wishlistRes.history || [];
      wishlistCountries = wishlistRes.countries || [];
    } else if (wishlistRes?.error && !isDemo) {
      partnerApiMessage = wishlistRes.error;
    }

    if (detailedSalesRes.success) {
      isLivePartnerData = true;
      salesData = detailedSalesRes;
    } else if (detailedSalesRes.error && !partnerApiMessage) {
      partnerApiMessage = detailedSalesRes.error;
    }

    if (isLivePartnerData && !partnerApiMessage) {
      partnerApiMessage = salesData?.partnerIdentity
        ? `${salesData.partnerIdentity.partnerName} (Partner #${salesData.partnerIdentity.partnerId}) • Canlı`
        : 'Steamworks Partner API Canlı Bağlı';
    }
  }

  const headerImage =
    storeDetails?.header_image ||
    game.headerImage ||
    (appId ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg` : undefined);

  const releaseDateText =
    storeDetails?.release_date?.date ||
    game.releaseDateText ||
    (isUnreleased ? 'Belirtilmedi' : isPlaytest ? 'Kapalı Beta' : 'Yayında');

  const isComingSoon = storeDetails?.release_date?.coming_soon ?? isUnreleased;
  const isFree = storeDetails?.is_free ?? (isDemo || isPlaytest);
  const priceFormatted =
    storeDetails?.price_overview?.final_formatted || (isFree ? 'Ücretsiz' : 'Yakında');

  const units = {
    lifetimeSteamUnits: salesData?.lifetimeSteamUnits || 0,
    lifetimeFreeLicenses: salesData?.lifetimeFreeLicenses || 0,
    lifetimeTotalUnits: salesData?.lifetimeTotalUnits || 0,
    lifetimeUnitsReturned: salesData?.lifetimeUnitsReturned || 0,
    todayComplimentaryUnits: salesData?.todayComplimentaryUnits || 0,
    todaySteamUnits: salesData?.todaySteamUnits || 0,
    todayTotalUnits: salesData?.todayTotalUnits || 0,
    last7DaysUnits: salesData?.last7DaysUnits || 0,
    last30DaysUnits: salesData?.last30DaysUnits || 0,
    packageId: salesData?.packageId || game.partnerPackageId,
    packageName: salesData?.packageName,
    keyRequestsCount: salesData?.keyRequestsCount || 0,
  };

  const grossUSD = salesData?.lifetimeRevenueGross || 0;
  const netUSD = salesData?.lifetimeRevenueNet || 0;
  const refundRate =
    units.lifetimeSteamUnits > 0
      ? Math.round((units.lifetimeUnitsReturned / units.lifetimeSteamUnits) * 1000) / 10
      : 0;

  const demoToWishlistRate =
    isDemo && units.lifetimeFreeLicenses > 0 && wishlistTotal > 0
      ? Math.round((wishlistTotal / units.lifetimeFreeLicenses) * 1000) / 10
      : 0;

  const displayWishlistTotal = isPlaytest || isDemo ? 0 : wishlistTotal;
  const retentionPercent =
    totalAddsAllTime > 0 ? Math.round((wishlistTotal / totalAddsAllTime) * 1000) / 10 : 0;

  const partnerDashboard: SteamworksStats = {
    lifetimeRevenueGross: grossUSD,
    lifetimeRevenueNet: netUSD,
    lifetimeSteamUnits: units.lifetimeSteamUnits,
    lifetimeFreeLicenses: units.lifetimeFreeLicenses,
    lifetimeTotalUnits: units.lifetimeTotalUnits,
    lifetimeUnitsReturned: units.lifetimeUnitsReturned,
    currentPlayers: liveCCU,
    dailyActiveUsers: 0,
    lifetimeUniqueUsers: 0,
    medianTimePlayedMinutes: 0,
    wishlists: displayWishlistTotal,
    todayComplimentaryUnits: units.todayComplimentaryUnits,
    todayTotalUnits: units.todayTotalUnits,
    todayTotalRevenue: salesData?.todayTotalRevenue || 0,
    lastUpdated: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
  };

  const regions =
    isDemo || isPlaytest
      ? salesData?.countries || []
      : wishlistCountries.length > 0
      ? wishlistCountries
      : salesData?.countries || [];

  const trendHistory =
    isDemo || isPlaytest
      ? salesData?.trendHistory || []
      : wishlistHistory.length > 0
      ? wishlistHistory
      : salesData?.trendHistory || [];

  return {
    appId: appId || '0',
    gameName: storeDetails?.name || game.name,
    status: game.status,
    headerImage,
    releaseDateText,
    isComingSoon,
    isFree,
    priceFormatted,
    isLivePartnerData,
    partnerKeyVerified: isLivePartnerData,
    partnerApiMessage,
    syncedAt: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    partnerDashboard,
    ccu: {
      current: liveCCU,
      peak24h: liveCCU,
      allTimePeak: liveCCU,
    },
    wishlist: {
      total: displayWishlistTotal,
      totalAddsAllTime: isPlaytest ? 0 : totalAddsAllTime,
      totalDeletesAllTime: isPlaytest ? 0 : totalDeletesAllTime,
      retentionPercent: isPlaytest ? 0 : retentionPercent,
      dailyChange: isPlaytest || isDemo ? 0 : liveDailyAdds - liveDailyDeletes,
      weeklyChange: isPlaytest || isDemo ? 0 : liveWeeklyAdds - liveWeeklyDeletes,
      conversionRate: demoToWishlistRate,
      followersCount: liveFollowers,
      isEstimated: false,
      totalAddsToday: isPlaytest || isDemo ? 0 : liveDailyAdds,
      totalDeletesToday: isPlaytest || isDemo ? 0 : liveDailyDeletes,
      platforms: isPlaytest || isDemo ? { windows: 0, mac: 0, linux: 0 } : wishlistPlatforms,
      languages: isPlaytest || isDemo ? [] : wishlistLanguages,
    },
    units,
    sales: {
      unitsSold: units.lifetimeSteamUnits,
      grossRevenueUSD: grossUSD,
      netRevenueUSD: netUSD,
      todayRevenueUSD: salesData?.todayTotalRevenue || 0,
      refundRate,
      averagePlaytimeHours: 0,
    },
    demoStats: isDemo
      ? {
          totalDownloads: units.lifetimeFreeLicenses,
          demoToWishlistRate,
          avgDemoPlayMinutes: 0,
          retentionRate: 0,
          uniqueUsers: 0,
          todayComplimentary: units.todayComplimentaryUnits,
        }
      : undefined,
    reviews: reviewSummary,
    regions,
    trendHistory,
  };
}

export const EMPTY_STEAM_METRICS: SteamMetrics = {
  appId: '',
  gameName: '',
  status: 'unreleased',
  headerImage: undefined,
  releaseDateText: '',
  isComingSoon: false,
  isFree: false,
  priceFormatted: '',
  isLivePartnerData: false,
  partnerKeyVerified: false,
  partnerApiMessage: '',
  syncedAt: '',
  ccu: { current: 0, peak24h: 0, allTimePeak: 0 },
  wishlist: {
    total: 0,
    totalAddsAllTime: 0,
    totalDeletesAllTime: 0,
    retentionPercent: 0,
    dailyChange: 0,
    weeklyChange: 0,
    conversionRate: 0,
    followersCount: 0,
    isEstimated: false,
    totalAddsToday: 0,
    totalDeletesToday: 0,
    platforms: { windows: 0, mac: 0, linux: 0 },
    languages: [],
  },
  units: {
    lifetimeSteamUnits: 0,
    lifetimeFreeLicenses: 0,
    lifetimeTotalUnits: 0,
    lifetimeUnitsReturned: 0,
    todayComplimentaryUnits: 0,
    todaySteamUnits: 0,
    todayTotalUnits: 0,
    last7DaysUnits: 0,
    last30DaysUnits: 0,
    keyRequestsCount: 0,
  },
  sales: {
    unitsSold: 0,
    grossRevenueUSD: 0,
    netRevenueUSD: 0,
    todayRevenueUSD: 0,
    refundRate: 0,
    averagePlaytimeHours: 0,
  },
  reviews: {
    total: 0,
    positivePercent: 0,
    status: 'Henüz İnceleme Yok',
    totalPositive: 0,
    totalNegative: 0,
  },
  regions: [],
  trendHistory: [],
};
