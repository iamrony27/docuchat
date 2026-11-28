import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND } from '@/config/brand';
import { useApp } from '@/state/AppContext';

const TABS = [
  { route: 'home', labelKey: 'home' as const, icon: 'home-outline', active: 'home' },
  { route: 'chat', labelKey: 'chat' as const, icon: 'chat-outline', active: 'chat' },
  { route: 'documents', labelKey: 'documents' as const, icon: 'folder-outline', active: 'folder' },
  { route: 'settings', labelKey: 'settings' as const, icon: 'cog-outline', active: 'cog' },
];

function TabItem({ tab, selected, onPress }: {
  tab: (typeof TABS)[number];
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useApp();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(selected ? 1 : 0.94, { damping: 16 }) }],
  }));
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={onPress} style={styles.tab}>
      <Animated.View style={[styles.pill, { backgroundColor: selected ? BRAND.blush : 'transparent' }, animatedStyle]}>
        <MaterialCommunityIcons
          name={(selected ? tab.active : tab.icon) as any}
          size={22}
          color={selected ? BRAND.coral : theme.colors.onSurfaceVariant}
        />
      </Animated.View>
      <Text style={[styles.label, { color: selected ? BRAND.coral : theme.colors.onSurfaceVariant }]}>
        {t(tab.labelKey)}
      </Text>
    </Pressable>
  );
}

export function AnimatedTabBar({
  active,
  onNavigate,
}: {
  active: string;
  onNavigate: (route: string) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: theme.colors.surface, paddingBottom: Math.max(insets.bottom, 10) }]}>
      {TABS.map((tab) => (
        <TabItem
          key={tab.route}
          tab={tab}
          selected={active === tab.route}
          onPress={() => onNavigate(tab.route)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 10, paddingHorizontal: 12 },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  pill: { width: 58, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '600' },
});
