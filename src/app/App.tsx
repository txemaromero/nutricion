import '@/i18n';

import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { LogBox } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/contexts/SessionContext';
import {
  CACHE_BUSTER,
  OFFLINE_MAX_AGE_MS,
  queryPersister,
  shouldPersistQuery,
} from '@/data/local/offlineCache';
import { colors } from '@/theme';

import { documentTitle } from './navigation/documentTitle';
import { navigationRef } from './navigation/navigationRef';
import { RootNavigator } from './navigation/RootNavigator';
import { connectOnlineManager, createQueryClient } from './queryClient';

connectOnlineManager();

// Logged by Firestore while it cannot reach its backend. Expected without a
// connection (the app shows its own notice): kept in the Metro console but
// not raised as development overlays.
LogBox.ignoreLogs([
  'Could not reach Cloud Firestore backend',
  /WebChannelConnection RPC '\w+' stream \S+ transport errored/,
]);

const persistOptions = {
  persister: queryPersister,
  maxAge: OFFLINE_MAX_AGE_MS,
  buster: CACHE_BUSTER,
  dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
};

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.divider,
  },
};

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SessionProvider>
          <NavigationContainer
            ref={navigationRef}
            theme={navigationTheme}
            documentTitle={{ formatter: (_options, route) => documentTitle(route?.name) }}
          >
            <RootNavigator />
          </NavigationContainer>
        </SessionProvider>
      </PersistQueryClientProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
