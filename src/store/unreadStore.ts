import {create} from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createJSONStorage, persist} from 'zustand/middleware';

function sumUnreadMap(map: Record<number, number>): number {
  return Object.values(map).reduce(
    (total, value) => total + Math.max(0, Number(value) || 0),
    0,
  );
}

function sanitizeUnreadMap(
  map: Record<number, number>,
): Record<number, number> {
  const sanitized: Record<number, number> = {};
  for (const [key, value] of Object.entries(map)) {
    const id = Number(key);
    if (!Number.isFinite(id) || id <= 0) {
      continue;
    }
    sanitized[id] = Math.max(0, Math.round(Number(value) || 0));
  }
  return sanitized;
}

interface UnreadState {
  totalChatUnread: number;
  unreadNotificationCount: number;
  unreadByConversation: Record<number, number>;
  setTotalChatUnread: (value: number) => void;
  setUnreadNotificationCount: (value: number) => void;
  setConversationUnread: (conversationId: number, value: number) => void;
  setConversationUnreadMap: (map: Record<number, number>) => void;
  resetUnread: () => void;
}

export const useUnreadStore = create<UnreadState>()(
  persist(
    set => ({
      totalChatUnread: 0,
      unreadNotificationCount: 0,
      unreadByConversation: {},
      setTotalChatUnread: value => set({totalChatUnread: Math.max(0, value)}),
      setUnreadNotificationCount: value =>
        set({unreadNotificationCount: Math.max(0, value)}),
      setConversationUnread: (conversationId, value) =>
        set(state => {
          const unreadByConversation = {
            ...state.unreadByConversation,
<<<<<<< Updated upstream
            [conversationId]: Math.max(0, Math.round(Number(value) || 0)),
=======
            [conversationId]: Math.max(0, value),
>>>>>>> Stashed changes
          };

          return {
            unreadByConversation,
            totalChatUnread: sumUnreadMap(unreadByConversation),
          };
        }),
<<<<<<< Updated upstream
      setConversationUnreadMap: map => {
        const sanitized = sanitizeUnreadMap(map);
        set({
          unreadByConversation: sanitized,
          totalChatUnread: sumUnreadMap(sanitized),
        });
      },
      resetUnread: () =>
        set({
          totalChatUnread: 0,
          unreadNotificationCount: 0,
          unreadByConversation: {},
=======
      setConversationUnreadMap: map =>
        set({
          unreadByConversation: map,
          totalChatUnread: sumUnreadMap(map),
>>>>>>> Stashed changes
        }),
    }),
    {
      name: 'unread-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        unreadByConversation: state.unreadByConversation,
        unreadNotificationCount: state.unreadNotificationCount,
      }),
      merge: (persistedState, currentState) => {
        const persisted =
          (persistedState as Partial<UnreadState> | undefined) ?? undefined;
        const unreadByConversation = persisted?.unreadByConversation ?? {};
        const unreadNotificationCount = Math.max(
          0,
          Number(persisted?.unreadNotificationCount ?? 0),
        );

        return {
          ...currentState,
          unreadByConversation,
          unreadNotificationCount,
          totalChatUnread: sumUnreadMap(unreadByConversation),
        };
      },
    },
  ),
);
