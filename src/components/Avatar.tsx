import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, fontWeight } from '@/theme';

import { AppText } from './AppText';

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/** Profile photo, or the user's initials when there is none. */
export function Avatar({ uri, name, size = 120 }: { uri?: string; name: string; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, box]}
        contentFit="cover"
        cachePolicy="memory-disk"
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('profile.avatarA11y', { name })}
        testID="avatar-image"
      />
    );
  }
  const initials = initialsOf(name);
  return (
    <View
      style={[styles.placeholder, box]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('profile.noPhotoA11y', { initials })}
      testID="avatar-initials"
    >
      <AppText style={[styles.initials, { fontSize: size / 2.6 }]}>{initials}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.surface },
  placeholder: { backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.onButton, fontWeight: fontWeight.bold },
});
