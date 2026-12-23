import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

/** Product photo with disk/memory cache (expo-image) and a neutral placeholder. */
export function ProductImage({ uri, size = 96 }: { uri?: string; size?: number }) {
  const box = { width: size, height: size };
  if (!uri) {
    return (
      <View style={[styles.placeholder, box]} importantForAccessibility="no-hide-descendants">
        <Ionicons name="nutrition-outline" size={size / 2} color={colors.textMuted} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.image, box]}
      contentFit="contain"
      cachePolicy="memory-disk"
      transition={150}
      accessibilityIgnoresInvertColors
      accessible={false}
      // Decorative (the product name is next to it). On the web expo-image
      // turns the label into the alt text, and alt="" marks it as decorative.
      accessibilityLabel=""
    />
  );
}

const styles = StyleSheet.create({
  image: { borderRadius: radius.md, backgroundColor: colors.surface },
  placeholder: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
