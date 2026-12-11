// src/context/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SteamDeveloperUser } from '../types/models';
import {
  verifySteamOpenIdCallback,
  fetchVerifiedSteamProfile,
} from '../services/steamAuthService';
import { clearPartnerLocalCaches } from '../services/steamService';

const SESSION_STORAGE_KEY = '@devapp_steam_openid_session_v2';

function isValidStoredSession(candidate: unknown): candidate is SteamDeveloperUser {
  if (!candidate || typeof candidate !== 'object') return false;
  const u = candidate as Partial<SteamDeveloperUser>;
  const validSteamId = typeof u.steamId64 === 'string' && /^\d{17}$/.test(u.steamId64);
  const validMethod = u.authMethod === 'steam_openid';
  const validAvatar = !u.avatarUrl || u.avatarUrl.startsWith('https://');
  const validProfile =
    typeof u.profileUrl === 'string' && u.profileUrl.startsWith('https://steamcommunity.com/');
  return validSteamId && validMethod && validAvatar && validProfile;
}

interface AuthContextType {
  user: SteamDeveloperUser | null;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  completeSteamOpenIdAuth: (
    callbackUrl: string,
    options?: { apiKey?: string; rememberMe?: boolean; expectedReturnTo?: string }
  ) => Promise<{ success: boolean; error?: string }>;
  refreshSteamProfile: (apiKey?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SteamDeveloperUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(SESSION_STORAGE_KEY)
      .then((sessionRaw) => {
        if (!mounted || !sessionRaw) return;
        const parsed: unknown = JSON.parse(sessionRaw);
        if (isValidStoredSession(parsed)) {
          setUser(parsed);
        } else {
          AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {});
        }
      })
      .catch(() => {
        AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {});
      })
      .finally(() => {
        if (mounted) setIsAuthLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const completeSteamOpenIdAuth = useCallback(
    async (
      callbackUrl: string,
      options?: { apiKey?: string; rememberMe?: boolean; expectedReturnTo?: string }
    ): Promise<{ success: boolean; error?: string }> => {
      const verification = await verifySteamOpenIdCallback(
        callbackUrl,
        options?.expectedReturnTo
      );

      if (!verification.valid || !verification.steamId64) {
        return {
          success: false,
          error: verification.error || 'Steam kimlik doğrulaması başarısız oldu.',
        };
      }

      const profile = await fetchVerifiedSteamProfile(verification.steamId64, options?.apiKey);
      setUser(profile);

      if (options?.rememberMe ?? true) {
        await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(profile)).catch(() => {});
      } else {
        await AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {});
      }

      return { success: true };
    },
    []
  );

  const refreshSteamProfile = useCallback(
    async (apiKey?: string) => {
      if (!user) return;
      const updated = await fetchVerifiedSteamProfile(user.steamId64, apiKey);
      setUser(updated);
      const existing = await AsyncStorage.getItem(SESSION_STORAGE_KEY).catch(() => null);
      if (existing) {
        await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      }
    },
    [user]
  );

  const logout = useCallback(async () => {
    setUser(null);
    await Promise.all([
      AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {}),
      clearPartnerLocalCaches().catch(() => {}),
    ]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAuthLoading,
        completeSteamOpenIdAuth,
        refreshSteamProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
