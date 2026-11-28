import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SegmentedButtons, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import type { ThemeMode } from '@/config/theme';
import { useApp } from '@/state/AppContext';

export default function AppearanceSettings() {
  const { themeMode, setThemeMode, t } = useApp();
  const theme = useTheme();
  return (
    <Screen>
      <AppBar title={t('appearance')} />
      <View style={[styles.hero, { backgroundColor: BRAND.lavender }]}>
        <Text style={[styles.heroTitle, { color: BRAND.navy }]}>Make it yours</Text>
        <Text style={[styles.heroBody, { color: theme.colors.onSurfaceVariant }]}>
          DocuChat follows Material 3 tonal colors. Choose the look that suits your device.
        </Text>
      </View>
      <Text style={[styles.label, { color: theme.colors.onSurface }]}>Theme</Text>
      <SegmentedButtons
        value={themeMode}
        onValueChange={(v) => setThemeMode(v as ThemeMode)}
        buttons={[
          { value: 'light', label: t('light'), icon: 'weather-sunny' },
          { value: 'dark', label: t('dark'), icon: 'weather-night' },
          { value: 'system', label: t('system'), icon: 'cellphone' },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, marginTop: 12 },
  heroTitle: { fontSize: 18, fontWeight: '800' },
  heroBody: { fontSize: 13, marginTop: 6, lineHeight: 19 },
  label: { fontSize: 16, fontWeight: '800', marginTop: 24, marginBottom: 10 },
});
