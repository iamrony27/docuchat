import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { createChat } from '@/db/chats';
import { getCollection, listDocuments, setDocumentCollection } from '@/db/documents';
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
    if (!id) return;
    getCollection(id).then(setCollection);
    listDocuments({ collectionId: id }).then(setDocuments);
    listDocuments().then(setAll);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const chat = async () => {
    const chatId = await createChat(collection?.name ?? 'Collection chat', id);
    router.push(`/chat/${chatId}`);
  };

  const removable = all.filter((doc) => doc.collectionId !== id);

  return (
    <Screen>
      <AppBar
        title={collection?.name ?? 'Collection'}
        right={(
          <IconButton
            icon="pencil-outline"
            accessibilityLabel="Rename collection"
            onPress={() => router.push({
              pathname: '/rename',
              params: { kind: 'collection', id: id ?? '', current: collection?.name ?? '' },
            })}
          />
        )}
      />
      <Button mode="contained" icon="chat-outline" onPress={chat} style={styles.chatButton}>
        Chat with this collection
      </Button>

      <Text style={[styles.section, { color: theme.colors.onSurface }]}>Documents in collection</Text>
      {documents.length === 0 ? (
        <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
          No documents in this collection yet.
        </Text>
      ) : (
        documents.map((item) => (
          <View key={item.id} style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}>
            <TouchableOpacity
              style={styles.rowMain}
              onPress={() => router.push(`/document/${item.id}`)}
            >
              <MaterialCommunityIcons name="file-document-outline" size={20} color={BRAND.coral} />
              <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.name}</Text>
            </TouchableOpacity>
            <IconButton
              icon="close"
              size={18}
              accessibilityLabel="Remove from collection"
              onPress={() => setDocumentCollection(item.id, null).then(() => { load(); refreshLibrary(); })}
            />
          </View>
        ))
      )}

      <Text style={[styles.section, { color: theme.colors.onSurface }]}>Add documents</Text>
      {removable.length === 0 ? (
        <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
          Every document is already in this collection.
        </Text>
      ) : (
        removable.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => setDocumentCollection(item.id, id!).then(() => { load(); refreshLibrary(); })}
          >
            <MaterialCommunityIcons name="plus-circle-outline" size={20} color={BRAND.success} />
            <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.name}</Text>
          </TouchableOpacity>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chatButton: { borderRadius: 18, marginTop: 12 },
  section: { fontSize: 16, fontWeight: '800', marginTop: 22, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, paddingLeft: 12, paddingRight: 4, marginBottom: 6, gap: 8 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  name: { flex: 1, fontSize: 14 },
});
