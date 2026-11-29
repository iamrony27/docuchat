import { router, useFocusEffect } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { createCollection, deleteCollection, getCollectionCounts, listCollections } from '@/db/documents';
import type { CollectionRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function CollectionsScreen() {
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    listCollections().then(setCollections);
    getCollectionCounts().then(setCounts);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const create = async () => {
    if (!name.trim()) return;
    try {
      await createCollection(name.trim());
      setName('');
      setAdding(false);
      load();
      refreshLibrary();
    } catch (error) {
      Alert.alert('Could not create collection', error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar title={t('collections')} right={<IconButton icon="plus" onPress={() => setAdding(!adding)} />} />
      {adding ? (
        <View style={[styles.addBox, { backgroundColor: theme.colors.surfaceVariant }]}>
          <TextInput
            autoFocus
            placeholder="Collection name"
            placeholderTextColor={theme.colors.onSurfaceVariant}
            value={name}
            onChangeText={setName}
            returnKeyType="done"
            onSubmitEditing={create}
            style={[styles.input, { color: theme.colors.onSurface, borderColor: theme.colors.outlineVariant }]}
          />
          <Button mode="contained" disabled={!name.trim()} onPress={create}>Create</Button>
        </View>
      ) : null}
      <FlatList
        data={collections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(`/collection/${item.id}`)}
            onLongPress={() => Alert.alert(t('delete'), item.name, [
              { text: t('cancel'), style: 'cancel' },
              { text: t('delete'), style: 'destructive', onPress: async () => { await deleteCollection(item.id); load(); refreshLibrary(); } },
            ])}
          >
            <View style={[styles.icon, { backgroundColor: item.color }]}>
              <MaterialCommunityIcons name="folder-outline" size={22} color={BRAND.navy} />
            </View>
            <View style={styles.info}>
              <Text style={[styles.name, { color: theme.colors.onSurface }]}>{item.name}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>{counts[item.id] ?? 0} documents</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.colors.onSurfaceVariant} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>No collections yet. Create one to group related documents.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12 },
  addBox: { borderRadius: 20, padding: 14, marginTop: 12, gap: 10 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  list: { gap: 8, paddingTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 14, gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  name: { fontWeight: '800', fontSize: 15 },
  empty: { textAlign: 'center', marginTop: 40 },
});
