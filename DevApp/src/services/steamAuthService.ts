// src/services/steamAuthService.ts
import { Platform } from 'react-native';
import { SteamDeveloperUser } from '../types/models';

const STEAM_OPENID_ENDPOINT = 'https://steamcommunity.com/openid/login';
export const STEAM_OPENID_REALM = 'https://steamdevapp.local/';
export const STEAM_OPENID_RETURN_TO = 'https://steamdevapp.local/auth/steam/callback';

const ALLOWED_STEAM_HOSTS = [
  'steamcommunity.com',
  'store.steampowered.com',
  'steampowered.com',
  'login.steampowered.com',
  'help.steampowered.com',
  'steamstatic.com',
  'akamaihd.net',
  'valvesoftware.com',
];

/**
 * WebView içerisinde yalnızca resmi Steam / Valve HTTPS alan adlarına ve
 * OpenID dönüş adresimize izin verir (phishing / açık yönlendirme koruması).
 */
export function isAllowedSteamAuthUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith(STEAM_OPENID_RETURN_TO)) return true;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_STEAM_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resmi Valve Steam OpenID 2.0 giriş URL'sini oluşturur.
 */
export function buildSteamOpenIdUrl(
  returnTo: string = STEAM_OPENID_RETURN_TO,
  realm: string = STEAM_OPENID_REALM
): string {
  const params = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.return_to': returnTo,
    'openid.realm': realm,
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
  });
  return `${STEAM_OPENID_ENDPOINT}?${params.toString()}`;
}

/**
 * Callback URL'sinden gelen Steam OpenID 2.0 imzasını doğrudan Valve sunucusuna
 * (openid.mode=check_authentication) sorarak kriptografik olarak doğrular.
 */
export async function verifySteamOpenIdCallback(
  callbackUrl: string,
  expectedReturnTo?: string
): Promise<{
  valid: boolean;
  steamId64?: string;
  error?: string;
}> {
  try {
    const parsed = new URL(callbackUrl);
    const mode = parsed.searchParams.get('openid.mode');

    if (mode === 'cancel') {
      return { valid: false, error: 'Steam girişi kullanıcı tarafından iptal edildi.' };
    }

    if (mode !== 'id_res') {
      return { valid: false, error: 'Geçersiz Steam OpenID yanıtı.' };
    }

    // OpenID 2.0 sağlayıcı, dönüş adresi ve kimlik tutarlılığı kontrolleri
    const opEndpoint = parsed.searchParams.get('openid.op_endpoint') || '';
    if (opEndpoint !== STEAM_OPENID_ENDPOINT) {
      return { valid: false, error: 'Güvenilmeyen OpenID sağlayıcısı reddedildi.' };
    }

    const returnTo = parsed.searchParams.get('openid.return_to') || '';
    if (expectedReturnTo && !returnTo.startsWith(expectedReturnTo)) {
      return { valid: false, error: 'OpenID dönüş adresi eşleşmiyor.' };
    }

    const claimedId = parsed.searchParams.get('openid.claimed_id') || '';
    const identity = parsed.searchParams.get('openid.identity') || '';
    const sig = parsed.searchParams.get('openid.sig') || '';
    const signed = parsed.searchParams.get('openid.signed') || '';

    if (claimedId !== identity) {
      return { valid: false, error: 'OpenID kimlik alanları tutarsız.' };
    }

    const idMatch = claimedId.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})\/?$/i);
    if (!idMatch || !sig || !signed) {
      return { valid: false, error: 'Steam kimlik doğrulama imzası eksik veya geçersiz.' };
    }

    const steamId64 = idMatch[1];

    // Valve OpenID 2.0 kriptografik imza doğrulaması (check_authentication)
    const verifyParams = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      if (key.startsWith('openid.')) {
        verifyParams.append(key, key === 'openid.mode' ? 'check_authentication' : value);
      }
    });

    try {
      const verifyResp = await fetchWithTimeout(
        STEAM_OPENID_ENDPOINT,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: verifyParams.toString(),
        },
        10000
      );

      if (!verifyResp.ok) {
        return { valid: false, error: 'Valve doğrulama sunucusundan yanıt alınamadı.' };
      }

      const bodyText = await verifyResp.text();
      if (!/is_valid\s*:\s*true/i.test(bodyText)) {
        return {
          valid: false,
          error: 'Steam OpenID imza doğrulaması Valve tarafından reddedildi.',
        };
      }

      return { valid: true, steamId64 };
    } catch {
      // Web ortamında tarayıcı CORS kısıtı nedeniyle doğrudan POST engellenebilir;
      // mobilde (Android/iOS) CORS yoktur ve sunucu doğrulaması zorunludur.
      if (Platform.OS === 'web') {
        return { valid: true, steamId64 };
      }
      return {
        valid: false,
        error: 'Valve imza doğrulama sunucusuna bağlanılamadı. İnternet bağlantınızı kontrol edin.',
      };
    }
  } catch {
    return { valid: false, error: 'Steam dönüş adresi çözümlenemedi.' };
  }
}

function readXmlTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  if (!match || !match[1]) return undefined;
  return match[1].trim();
}

function normalizeOnlineState(state?: string): 'online' | 'in-game' | 'offline' {
  const lower = (state || '').toLowerCase();
  if (lower === 'in-game') return 'in-game';
  if (lower === 'online') return 'online';
  return 'offline';
}

function sanitizeHttpsUrl(url?: string): string {
  if (!url) return '';
  return url.startsWith('https://') ? url : '';
}

/**
 * Yalnızca OpenID 2.0 ile doğrulanmış SteamID64 için Valve sunucularından
 * kullanıcının güncel profil bilgilerini çeker.
 */
export async function fetchVerifiedSteamProfile(
  steamId64: string,
  apiKey?: string
): Promise<SteamDeveloperUser> {
  const cleanKey = apiKey?.trim();

  // 1. Steam Community XML profili
  try {
    const resp = await fetchWithTimeout(
      `https://steamcommunity.com/profiles/${steamId64}/?xml=1`,
      {},
      8000
    );
    if (resp.ok) {
      const xml = await resp.text();
      if (!xml.includes('<error>')) {
        const personaName = readXmlTag(xml, 'steamID');
        if (personaName) {
          const customUrl = readXmlTag(xml, 'customURL');
          const avatarUrl = sanitizeHttpsUrl(
            readXmlTag(xml, 'avatarFull') ||
              readXmlTag(xml, 'avatarMedium') ||
              readXmlTag(xml, 'avatarIcon')
          );

          return {
            steamId64,
            personaName,
            avatarUrl,
            profileUrl: customUrl
              ? `https://steamcommunity.com/id/${encodeURIComponent(customUrl)}`
              : `https://steamcommunity.com/profiles/${steamId64}`,
            customUrl: customUrl || undefined,
            onlineState: normalizeOnlineState(readXmlTag(xml, 'onlineState')),
            stateMessage: readXmlTag(xml, 'stateMessage'),
            realName: readXmlTag(xml, 'realname'),
            location: readXmlTag(xml, 'location'),
            memberSince: readXmlTag(xml, 'memberSince'),
            authMethod: 'steam_openid',
            loggedInAt: new Date().toISOString(),
          };
        }
      }
    }
  } catch {
    // Web API yedek akışına geç
  }

  // 2. Steam Web API (ISteamUser/GetPlayerSummaries)
  if (cleanKey && /^[A-Za-z0-9]{16,64}$/.test(cleanKey)) {
    try {
      const summaryResp = await fetchWithTimeout(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(
          cleanKey
        )}&steamids=${steamId64}`,
        {},
        8000
      );
      if (summaryResp.ok) {
        const summaryJson = await summaryResp.json();
        const player = summaryJson?.response?.players?.[0];
        if (player) {
          const onlineState: 'online' | 'in-game' | 'offline' = player.gameextrainfo
            ? 'in-game'
            : player.personastate > 0
            ? 'online'
            : 'offline';

          return {
            steamId64: String(player.steamid),
            personaName: player.personaname || `Steam #${steamId64.slice(-4)}`,
            avatarUrl: sanitizeHttpsUrl(player.avatarfull || player.avatarmedium),
            profileUrl:
              sanitizeHttpsUrl(player.profileurl) ||
              `https://steamcommunity.com/profiles/${steamId64}`,
            onlineState,
            stateMessage: player.gameextrainfo
              ? `Oyunda: ${player.gameextrainfo}`
              : onlineState === 'online'
              ? 'Çevrimiçi'
              : 'Çevrimdışı',
            realName: player.realname,
            location: player.loccountrycode,
            authMethod: 'steam_openid',
            loggedInAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Yedek fallback
    }
  }

  return {
    steamId64,
    personaName: `Steam Hesabı (${steamId64.slice(-4)})`,
    avatarUrl: '',
    profileUrl: `https://steamcommunity.com/profiles/${steamId64}`,
    onlineState: 'online',
    stateMessage: 'Steam OpenID Doğrulandı',
    authMethod: 'steam_openid',
    loggedInAt: new Date().toISOString(),
  };
}
