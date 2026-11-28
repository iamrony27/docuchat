import { useLocalSearchParams, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { ProviderForm } from '@/components/ProviderForm';
import { BRAND } from '@/config/brand';
import { deleteProvider, getProvider, setDefaultProvider } from '@/db/providers';
import type { AIProviderRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function EditProvider() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [provider, setProvider] = useState<AIProviderRecord | null>(null);
  const theme = useTheme();
  const { refreshLibrary } = useApp();
  useEffect(() => { getProvider(id!).then(setProvider); }, [id]);

  return (
    <Screen>
      <AppBar
        title={provider?.name ?? 'Edit provider'}
        right={<IconButton icon="delete-outline" iconColor={BRAND.danger} onPress={() => Alert.alert('Delete provider', 'Are you sure?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => deleteProvider(id!).then(() => { refreshLibrary(); router.back(); }) },
        ])} />}
      />
      {provider ? <ProviderForm initial={provider} /> : null}
      <Button mode="outlined" icon="check" onPress={() => setDefaultProvider(id!).then(() => { refreshLibrary(); router.back(); })}>
        Set as default
      </Button>
      <Button mode="contained" onPress={() => router.push(`/providers/${id}/test`)} style={{ marginTop: 10 }}>
        Test connection
      </Button>
      <Button onPress={() => router.push('/providers')} style={{ marginTop: 10 }}>{theme.dark ? 'Back to list' : 'Back to list'}</Button>
    </Screen>
  );
}
