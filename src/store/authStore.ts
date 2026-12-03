import {create} from 'zustand';

import {authApi} from '../api/authApi';
import {setAuthToken} from '../api/client';
import {
  clearSessionUser,
  clearSessionToken,
  getFallbackPushId,
  getSessionToken,
  getSessionUser,
  setFallbackPushId,
  setSessionToken,
  setSessionUser,
} from '../services/sessionStorage';
import type {User} from '../types/models';
import {toErrorMessage} from '../utils/api';
import {clearBadgeAndNotifications} from '../services/badgeService';
import {getPushSubscriptionId, setPushIdentity} from '../services/pushService';
import {useUnreadStore} from './unreadStore';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isBootstrapping: boolean;
  error: string | null;
  bootstrapSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  isBootstrapping: true,
  error: null,

  bootstrapSession: async () => {
    set({isBootstrapping: true, error: null});

    try {
      const token = await getSessionToken();
      const user = await getSessionUser<User>();
      if (!token || !user) {
        await clearSessionToken();
        await clearSessionUser();
        useUnreadStore.getState().resetUnread();
        clearBadgeAndNotifications();
        set({
          isAuthenticated: false,
          isBootstrapping: false,
          token: null,
          user: null,
        });
        return;
      }

      setAuthToken(token);
      set({
        user,
        token,
        isAuthenticated: true,
        isBootstrapping: false,
      });
    } catch {
      await clearSessionToken();
      await clearSessionUser();
      setAuthToken(null);
      setPushIdentity(null);
      useUnreadStore.getState().resetUnread();
      clearBadgeAndNotifications();
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isBootstrapping: false,
      });
    }
  },

  login: async (email: string, password: string) => {
    set({isLoading: true, error: null});

    try {
      const pushId = await getPushSubscriptionId();
<<<<<<< Updated upstream
      let effectivePushId = pushId?.trim() || '';

      if (!effectivePushId) {
        const storedFallback = await getFallbackPushId();
        if (storedFallback?.trim()) {
          effectivePushId = storedFallback.trim();
        } else {
          const generatedFallback = `rn-fallback-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 10)}`;
          await setFallbackPushId(generatedFallback);
          effectivePushId = generatedFallback;
        }
      }
=======
      const effectivePushId = pushId?.trim() || null;
>>>>>>> Stashed changes

      const result = await authApi.login(email.trim(), password, effectivePushId);
      const token = result.token;
      const user = result.user;

      await setSessionToken(token);
      await setSessionUser(user);
      setAuthToken(token);
      setPushIdentity(String(user.id));

      // Clear persisted unread counters from any previous session so stale
      // conversation IDs never inflate the new user's badge counts.
      useUnreadStore.getState().resetUnread();
      clearBadgeAndNotifications();

      set({
        user,
        token,
        isAuthenticated: true,
      });
    } catch (error) {
      set({error: toErrorMessage(error)});
      throw error;
    } finally {
      set({isLoading: false});
    }
  },

  logout: async () => {
    const token = get().token;

    try {
      if (token) {
        await authApi.logout();
      }
    } catch {
      // Ignore logout API errors so local session can still be cleared.
    } finally {
      await clearSessionToken();
      await clearSessionUser();
      setAuthToken(null);
      setPushIdentity(null);
      useUnreadStore.getState().resetUnread();
      clearBadgeAndNotifications();
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        error: null,
      });
    }
  },
}));
