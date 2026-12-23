import { createNavigationContainerRef } from '@react-navigation/native';

import type { RootStackParamList } from './types';

/** Navigation from outside the screens, e.g. when a notification is tapped. */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
