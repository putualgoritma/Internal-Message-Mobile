import React, {useEffect} from 'react';
import {
  ActivityIndicator,
  AppState,
  LogBox,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import {APP_CONFIG} from './src/config/appConfig';
import {AppNavigator} from './src/navigation/AppNavigator';
import {navigate} from './src/navigation/NavigationService';
import {
  initializePush,
  requestPushPermissionIfNeeded,
  setPushIdentity,
} from './src/services/pushService';
import {setBadgeCount} from './src/services/badgeService';
import {useRealtime} from './src/hooks/useRealtime';
import {useAuthStore} from './src/store/authStore';
import {useChatStore} from './src/store/chatStore';
import {useUnreadStore} from './src/store/unreadStore';
import {colors} from './src/theme/colors';

function AppBootstrap(): React.JSX.Element {
  const isBootstrapping = useAuthStore(state => state.isBootstrapping);
  const bootstrapSession = useAuthStore(state => state.bootstrapSession);
  const userId = useAuthStore(state => state.user?.id);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const totalChatUnread = useUnreadStore(state => state.totalChatUnread);

  useRealtime();

  useEffect(() => {
<<<<<<< Updated upstream
    if (!isAuthenticated) {
      useChatStore.getState().resetChatState();
      setBadgeCount(0);
      return;
    }

    // Launcher badge should strictly match unread chat messages.
=======
    // Launcher badge should reflect unread chat messages.
>>>>>>> Stashed changes
    setBadgeCount(totalChatUnread);
  }, [isAuthenticated, totalChatUnread]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      const authState = useAuthStore.getState();
      if (!authState.isAuthenticated) {
        setBadgeCount(0);
        return;
      }

      if (nextState === 'background' || nextState === 'inactive') {
        setBadgeCount(useUnreadStore.getState().totalChatUnread);
        return;
      }

      if (nextState === 'active') {
        useChatStore
          .getState()
          .fetchConversations()
          .catch(() => {
            // Store already captures error state.
          });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    LogBox.ignoreLogs([
      'The result of getSnapshot should be cached to avoid an infinite loop',
      'Maximum update depth exceeded',
    ]);
  }, []);

  useEffect(() => {
    bootstrapSession().catch(() => {
      // bootstrap errors are handled in auth store.
    });
  }, [bootstrapSession]);

  useEffect(() => {
    initializePush(
      payload => {
        const conversationId = Number(
          payload?.conversation_id ?? payload?.conversationId ?? 0,
        );

        if (conversationId > 0) {
          navigate('ChatRoom', {conversationId});
          return;
        }

        navigate('MainTabs');
      },
      () => {
        if (useAuthStore.getState().isAuthenticated) {
          useChatStore
            .getState()
            .fetchConversations()
            .catch(() => {});
        }
      },
    );
  }, []);

  useEffect(() => {
    if (!APP_CONFIG.oneSignalAppId) {
      return;
    }

    if (isAuthenticated && userId) {
      requestPushPermissionIfNeeded();
      setPushIdentity(String(userId));
      return;
    }

    setPushIdentity(null);
  }, [isAuthenticated, userId]);

  if (isBootstrapping) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  return <AppNavigator />;
}

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <AppBootstrap />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});

export default App;
