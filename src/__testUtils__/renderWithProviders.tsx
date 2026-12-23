import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { User } from 'firebase/auth';
import type { ComponentType, ReactElement } from 'react';

import type { RootStackParamList } from '@/app/navigation/types';
import { SessionContext, type SessionValue } from '@/contexts/SessionContext';
import type { UserProfile } from '@/types';

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    uid: 'u1',
    email: 'ana@example.com',
    displayName: 'Ana García López',
    emailVerified: true,
    photoURL: null,
    providerData: [{ providerId: 'password' }],
    ...overrides,
  } as unknown as User;
}

export function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    nombre: 'Ana',
    apellidos: 'García López',
    email: 'ana@example.com',
    fechaNacimiento: new Date(1955, 2, 3),
    genero: 'femenino',
    conditionIds: [],
    privacyAcceptedAt: new Date(2026, 11, 1),
    privacyVersion: 'v1',
    profileCompleted: true,
    createdAt: new Date(2026, 11, 1),
    updatedAt: new Date(2026, 11, 1),
    ...overrides,
  };
}

export function makeSession(overrides: Partial<SessionValue> = {}): SessionValue {
  return {
    stage: 'ready',
    user: makeUser(),
    profile: makeProfile(),
    error: null,
    registrationDraft: null,
    setRegistrationDraft: jest.fn(),
    notice: null,
    setNotice: jest.fn(),
    retry: jest.fn(),
    ...overrides,
  };
}

export function testQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}

/** Renders a tree with the app providers (session value is injected). */
export function renderWithProviders(
  ui: ReactElement,
  { session = makeSession(), queryClient = testQueryClient() } = {},
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionContext.Provider value={session}>
        <NavigationContainer>{ui}</NavigationContainer>
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Renders one screen inside a real stack (route name matters for some screens). */
export function renderScreen(
  name: keyof RootStackParamList,
  component: ComponentType<any>,
  options: Parameters<typeof renderWithProviders>[1] & {
    params?: object;
    /** Other routes the screen may navigate to. */
    extraScreens?: Partial<Record<keyof RootStackParamList, ComponentType<any>>>;
  } = {},
) {
  const { params, extraScreens = {}, ...rest } = options;
  return renderWithProviders(
    <Stack.Navigator>
      <Stack.Screen name={name} component={component} initialParams={params as never} />
      {Object.entries(extraScreens).map(([extraName, extraComponent]) => (
        <Stack.Screen
          key={extraName}
          name={extraName as keyof RootStackParamList}
          component={extraComponent as ComponentType<any>}
        />
      ))}
    </Stack.Navigator>,
    rest,
  );
}
