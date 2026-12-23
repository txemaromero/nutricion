import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { HomeScreen } from '@/screens/Home/HomeScreen';
import { ProfileScreen } from '@/screens/Profile/ProfileScreen';
import { ScanScreen } from '@/screens/Scan/ScanScreen';
import { colors, fontSize, minTouchSize, spacing } from '@/theme';

import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

type IconName = keyof typeof Ionicons.glyphMap;

const icons: Record<keyof MainTabParamList, [IconName, IconName]> = {
  Home: ['home', 'home-outline'],
  Scan: ['barcode', 'barcode-outline'],
  Profile: ['person-circle', 'person-circle-outline'],
};

const ICON_SIZE = 28;

/**
 * The library gives the bar a fixed height (49 dp + inset), which cuts the
 * labels with large system text (checked at 200 %). It grows with the font
 * scale instead.
 */
export function tabBarHeight(fontScale: number, bottomInset: number): number {
  const label = Math.ceil(fontSize.small * Math.max(fontScale, 1) * 1.3);
  return Math.max(minTouchSize, spacing.sm * 2 + ICON_SIZE + spacing.xs + label) + bottomInset;
}

export function MainTabs() {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const height = tabBarHeight(fontScale, insets.bottom);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: fontSize.small },
        tabBarItemStyle: { minHeight: minTouchSize },
        tabBarStyle: { height },
        tabBarIcon: ({ focused, color }) => {
          const [active, inactive] = icons[route.name];
          return <Ionicons name={focused ? active : inactive} size={ICON_SIZE} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: t('tabs.home'),
          tabBarAccessibilityLabel: t('tabs.homeA11y'),
          tabBarButtonTestID: 'tab-home',
        }}
      />
      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        options={{
          title: t('tabs.scan'),
          tabBarAccessibilityLabel: t('tabs.scanA11y'),
          tabBarButtonTestID: 'tab-scan',
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: t('tabs.profile'),
          tabBarAccessibilityLabel: t('tabs.profileA11y'),
          tabBarButtonTestID: 'tab-profile',
        }}
      />
    </Tab.Navigator>
  );
}
