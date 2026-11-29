import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { ProviderLogo } from '@/components/ProviderLogo';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { providerBrand } from '@/config/providerBrand';
import { getProvider } from '@/db/providers';
import { testProviderConnection } from '@/core/providers/adapters';
import type { AIProviderRecord } from '@/core/types';

export default function ProviderTest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const [provider, setProvider] = useState<AIProviderRecord | null>(null);
  const [result, setResult] = useState<{ ok: boolean; detail: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { getProvider(id!).then(setProvider); }, [id]);

  const run = async () => {
    if (!provider) return;
    setLoading(true);
    setResult(null);
    try {
      setResult(await testProviderConnection(provider));
    } catch (error) {
      setResult({ ok: false, detail: error instanceof Error ? error.message : String(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <AppBar title="Connection test" />
      <View style={[styles.panel, { backgroundColor: theme.colors.surfaceVariant }]}>
        <ProviderLogo protocol={provider?.protocol ?? 'openai'} size={56} />
        <Text style={[styles.name, { color: theme.colors.onSurface }]}>{provider?.name ?? 'Loading…'}</Text>
        <Text style={{ color: theme.colors.onSurfaceVariant }}>
          {providerBrand(provider?.protocol ?? 'openai').name} · {provider?.modelId}
        </Text>
      </View>
      {loading ? <ActivityIndicator color={BRAND.coral} style={styles.loading} /> : null}
      {result ? (
        <Text style={[styles.result, { color: result.ok ? BRAND.success : BRAND.danger }]}>
          {result.ok ? '✓ ' : '✗ '}{result.detail}
        </Text>
      ) : null}
      <Button mode="contained" onPress={run} disabled={loading || !provider} style={styles.button}>Run test</Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 24, padding: 24, alignItems: 'center', marginTop: 14 },
  name: { fontSize: 18, fontWeight: '800', marginTop: 10 },
  loading: { marginTop: 24 },
  result: { marginTop: 20, lineHeight: 20 },
  button: { borderRadius: 18, marginTop: 20 },
});
