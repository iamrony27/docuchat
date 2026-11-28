import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SegmentedButtons, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import type { Language } from '@/localization';
import { useApp } from '@/state/AppContext';

export default function LanguageSettings() {
  const { language, setLanguage, t } = useApp();
  const theme = useTheme();
  return (
    <Screen>
      <AppBar title={t('language')} />
      <View style={[styles.hero, { backgroundColor: BRAND.sky }]}>
        <Text style={[styles.title, { color: BRAND.navy }]}>ভাষা · भाषा · Language</Text>
        <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>
          UI language and AI answer language. Documents in all three languages are searchable regardless of this setting.
        </Text>
      </View>
      <SegmentedButtons
        value={language}
        onValueChange={(v) => setLanguage(v as Language)}
        buttons={[
          { value: 'en', label: t('english') },
          { value: 'bn', label: t('bengali') },
          { value: 'hi', label: t('hindi') },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, marginTop: 12 },
  title: { fontSize: 18, fontWeight: '800' },
  body: { fontSize: 13, marginTop: 6, lineHeight: 19 },
});
