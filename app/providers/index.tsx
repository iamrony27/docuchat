import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { ProviderLogo } from '@/components/ProviderLogo';
import { Screen } from '@/components/Screen';
import { providerBrand } from '@/config/providerBrand';
import { maskKey, ensureDefaultProvider } from '@/config/providers';
import { deleteProvider, listProviders, setDefaultProvider, toggleProviderEnabled } from '@/db/providers';
import type { AIProviderRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function ProvidersScreen() {
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [providers, setProviders] = useState<AIProviderRecord[]>([]);
  const load = useCallback(() => {
    ensureDefaultProvider().then(() => listProviders()).then(setProviders);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar title={t('aiProviders')} right={<IconButton icon="plus" onPress={() => router.push('/providers/add')} />} />
      <Text style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        NVIDIA is the default provider. Credentials are stored in app-private storage; never share your key publicly.
      </Text>
      <FlatList
        data={providers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(`/providers/${item.id}`)}
          >
            <ProviderLogo protocol={item.protocol} size={44} />
            <View style={styles.info}>
              <Text style={[styles.name, { color: theme.colors.onSurface }]}>{item.name} {item.isDefault ? '· default' : ''}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>{providerBrand(item.protocol).name} · {item.modelId}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 11 }}>
                {item.id === 'nvidia-default' ? 'Built-in key · hidden' : maskKey(item.apiKey)}
              </Text>
            </View>
            <Switch value={Boolean(item.enabled)} onValueChange={() => toggleProviderEnabled(item.id).then(load)} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 30 }}>No providers configured.</Text>}
      />
      {providers.length ? (
        <Button mode="contained" icon="plus" onPress={() => router.push('/providers/add')} style={styles.button}>
          {t('addProvider')}
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 10 },
  list: { paddingTop: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 12, gap: 10 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  name: { fontWeight: '800', fontSize: 14 },
  button: { borderRadius: 18, marginTop: 10 },
});
