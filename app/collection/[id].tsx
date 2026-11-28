import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { createChat } from '@/db/chats';
import { getCollection, listDocuments, renameCollection, setDocumentCollection } from '@/db/documents';
import type { CollectionRecord, DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function CollectionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [collection, setCollection] = useState<CollectionRecord | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [all, setAll] = useState<DocumentRecord[]>([]);

  const load = useCallback(() => {
    getCollection(id!).then(setCollection);
    listDocuments({ collectionId: id! }).then(setDocuments);
    listDocuments().then(setAll);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const chat = async () => {
    const chatId = await createChat(collection?.name ?? 'Collection chat', id);
    router.push(`/chat/${chatId}`);
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar
        title={collection?.name ?? 'Collection'}
        right={<IconButton icon="pencil-outline" onPress={() => {
          const next = `${collection?.name ?? ''} (renamed)`;
          renameCollection(id!, next).then(load);
        }} />}
      />
      <Button mode="contained" icon="chat-outline" onPress={chat} style={styles.chatButton}>Chat with this collection</Button>
      <Text style={[styles.section, { color: theme.colors.onSurface }]}>Documents in collection</Text>
      <FlatList
        data={documents}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(`/document/${item.id}`)}
          >
            <MaterialCommunityIcons name="file-document-outline" size={20} color={BRAND.coral} />
            <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.name}</Text>
            <IconButton icon="close" size={18} onPress={() => setDocumentCollection(item.id, null).then(() => { load(); refreshLibrary(); })} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 20 }}>No documents in this collection yet.</Text>}
      />
      <Text style={[styles.section, { color: theme.colors.onSurface }]}>Add documents</Text>
      <FlatList
        data={all.filter((d) => d.collectionId !== id)}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => setDocumentCollection(item.id, id!).then(() => { load(); refreshLibrary(); })}
          >
            <MaterialCommunityIcons name="plus-circle-outline" size={20} color={BRAND.success} />
            <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.name}</Text>
          </TouchableOpacity>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12 },
  chatButton: { borderRadius: 18, marginTop: 12 },
  section: { fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 10, marginBottom: 6, gap: 8 },
  name: { flex: 1, fontSize: 14 },
});
