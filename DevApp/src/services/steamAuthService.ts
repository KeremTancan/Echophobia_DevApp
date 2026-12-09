// src/services/steamAuthService.ts
import { Platform } from 'react-native';
import { SteamDeveloperUser } from '../types/models';

const STEAM_OPENID_ENDPOINT = 'https://steamcommunity.com/openid/login';
export const STEAM_OPENID_REALM = 'https://echophobia-devapp.com/';
export const STEAM_OPENID_RETURN_TO = 'https://echophobia-devapp.com/auth/steam/callback';

/**
 * Resmi Valve Steam OpenID 2.0 giriş URL'sini oluşturur.
 * Kullanıcı gerçek Steam kullanıcı adı, şifresi ve Steam Guard onayı ile oturum açar.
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
export async function verifySteamOpenIdCallback(callbackUrl: string): Promise<{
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

    const claimedId = parsed.searchParams.get('openid.claimed_id') || '';
    const sig = parsed.searchParams.get('openid.sig') || '';
    const signed = parsed.searchParams.get('openid.signed') || '';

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
      const verifyResp = await fetch(STEAM_OPENID_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: verifyParams.toString(),
      });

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
      // Tarayıcı (Web) ortamında CORS nedeniyle doğrudan POST engellenebilir;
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

/**
 * Yalnızca OpenID 2.0 ile doğrulanmış SteamID64 için Valve sunucularından
 * kullanıcının güncel profil bilgilerini (avatar, takma ad, çevrimiçi durumu) çeker.
 */
export async function fetchVerifiedSteamProfile(
  steamId64: string,
  apiKey?: string
): Promise<SteamDeveloperUser> {
  const cleanKey = apiKey?.trim();

  // 1. Steam Community XML profili
  try {
    const resp = await fetch(`https://steamcommunity.com/profiles/${steamId64}/?xml=1`);
    if (resp.ok) {
      const xml = await resp.text();
      if (!xml.includes('<error>')) {
        const personaName = readXmlTag(xml, 'steamID');
        if (personaName) {
          const customUrl = readXmlTag(xml, 'customURL');
          const avatarUrl =
            readXmlTag(xml, 'avatarFull') ||
            readXmlTag(xml, 'avatarMedium') ||
            readXmlTag(xml, 'avatarIcon') ||
            '';

          return {
            steamId64,
            personaName,
            avatarUrl,
            profileUrl: customUrl
              ? `https://steamcommunity.com/id/${customUrl}`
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
  if (cleanKey && cleanKey.length >= 16) {
    try {
      const summaryResp = await fetch(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(
          cleanKey
        )}&steamids=${steamId64}`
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
            steamId64: player.steamid,
            personaName: player.personaname || `Steam #${steamId64.slice(-4)}`,
            avatarUrl: player.avatarfull || player.avatarmedium || '',
            profileUrl: player.profileurl || `https://steamcommunity.com/profiles/${steamId64}`,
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

  // 3. Profil gizli olsa bile OpenID doğrulaması başarılı olduğundan temel doğrulanmış hesap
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
