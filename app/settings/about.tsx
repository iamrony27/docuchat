import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Button, Switch, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BrandMark } from '@/components/BrandMark';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { DEVELOPER_UPI, GITHUB_REPO_URL } from '@/config/support';
import { providerBrand } from '@/config/providerBrand';
import { activeProvider } from '@/config/providers';
import { hasStarredRepo, markRepoStarred, unmarkRepoStarred } from '@/core/support/starPrompt';
import type { AIProviderRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

const version = Constants.expoConfig?.version ?? '0.1.5';
const versionCode = (Constants.expoConfig?.android as { versionCode?: number } | undefined)?.versionCode ?? 6;

export default function AboutScreen() {
  const theme = useTheme();
  const { t } = useApp();
  const [starred, setStarred] = useState(false);
  const [provider, setProvider] = useState<AIProviderRecord | null>(null);

  useEffect(() => { hasStarredRepo().then(setStarred).catch(() => {}); }, []);
  useEffect(() => {
    let alive = true;
    activeProvider()
      .then((next) => { if (alive) setProvider(next); })
      .catch(() => { if (alive) setProvider(null); });
    return () => { alive = false; };
  }, []);

  const providerLabel = provider
    ? `${providerBrand(provider.protocol).name} · ${provider.modelId}`
    : 'Not configured';

  const copyUpi = async () => {
    await Clipboard.setStringAsync(DEVELOPER_UPI);
    Alert.alert('Copied', 'UPI ID copied to clipboard.');
  };

  const toggleStarred = (value: boolean) => {
    setStarred(value);
    void (value ? markRepoStarred() : unmarkRepoStarred());
  };

  return (
    <Screen>
      <View style={styles.center}>
        <BrandMark size={130} />
        <Text style={[styles.name, { color: theme.colors.onSurface }]}>{t('appName')}</Text>
        <Text style={[styles.tagline, { color: theme.colors.onSurfaceVariant }]}>{t('tagline')}</Text>
      </View>

      <View style={[styles.panel, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Row label={t('version')} value={`${version} (${versionCode})`} theme={theme} />
        <Row label="AI provider" value={providerLabel} theme={theme} />
        <Row label="OCR" value="OCRia-nano-1 (native) / consented cloud OCR" theme={theme} />
        <Row label="Search" value="SQLite FTS5 + vector similarity" theme={theme} />
        <Row label="License" value="MIT (app code)" theme={theme} />
      </View>

      <View style={[styles.support, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View style={styles.supportHead}>
          <View style={[styles.supportIcon, { backgroundColor: BRAND.butter }]}>
            <MaterialCommunityIcons name="coffee-outline" size={22} color="#B98200" />
          </View>
          <View style={styles.supportInfo}>
            <Text style={[styles.supportTitle, { color: theme.colors.onSurface }]}>Support the developer</Text>
            <Text style={[styles.supportText, { color: theme.colors.onSurfaceVariant }]}>
              Enjoying DocuChat? Buy me a coffee with UPI.
            </Text>
          </View>
        </View>
        <View style={styles.upiRow}>
          <Text style={[styles.upi, { color: theme.colors.onSurface }]}>{DEVELOPER_UPI}</Text>
          <Button compact mode="contained-tonal" icon="content-copy" onPress={copyUpi}>Copy</Button>
        </View>
      </View>

      <View style={[styles.support, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View style={styles.supportHead}>
          <View style={[styles.supportIcon, { backgroundColor: BRAND.blush }]}>
            <MaterialCommunityIcons name="github" size={22} color={BRAND.coral} />
          </View>
          <View style={styles.supportInfo}>
            <Text style={[styles.supportTitle, { color: theme.colors.onSurface }]}>Star on GitHub</Text>
            <Text style={[styles.supportText, { color: theme.colors.onSurfaceVariant }]}>
              github.com/iamrony27/docuchat
            </Text>
          </View>
        </View>
        <View style={styles.starActions}>
          <Button compact icon="star" onPress={() => { void Linking.openURL(GITHUB_REPO_URL); }}>Open repo</Button>
          <View style={styles.switchRow}>
            <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 13 }}>I've starred it</Text>
            <Switch value={starred} onValueChange={toggleStarred} />
          </View>
        </View>
      </View>

      <Button icon="shield-check-outline" onPress={() => Linking.openURL('https://huggingface.co/llamaindex/OCRia-nano-1')}>
        Model &amp; license details
      </Button>
      <Text style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        Brand assets supplied by the project owner. OCRia-nano-1 is licensed under ocria-nano-1-license (OpenRAIL-M derivative); review its use restrictions before commercial distribution.
      </Text>
    </Screen>
  );
}

function Row({ label, value, theme }: { label: string; value: string; theme: any }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text style={[styles.value, { color: theme.colors.onSurface }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', marginTop: 24 },
  name: { fontSize: 30, fontWeight: '800', marginTop: 10 },
  tagline: { fontSize: 14, marginTop: 2 },
  panel: { borderRadius: 22, padding: 16, marginTop: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  label: { fontSize: 13 },
  value: { fontWeight: '700', fontSize: 13, maxWidth: '60%', textAlign: 'right' },
  support: { borderRadius: 22, padding: 16, marginTop: 14 },
  supportHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  supportIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  supportInfo: { flex: 1 },
  supportTitle: { fontSize: 15, fontWeight: '800' },
  supportText: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  upiRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 10 },
  upi: { fontSize: 14, fontWeight: '700', flex: 1 },
  starActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 20 },
});
