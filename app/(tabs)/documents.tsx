import { router, useFocusEffect } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, Searchbar, SegmentedButtons, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { BRAND } from '@/config/brand';
import { listCollections, listDocuments } from '@/db/documents';
import type { DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

type SortKey = 'newest' | 'oldest' | 'name' | 'size' | 'fileType';

export default function DocumentsTab() {
  const theme = useTheme();
  const { t, libraryVersion } = useApp();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [sort, setSort] = useState<SortKey>('newest');
  const [favorites, setFavorites] = useState(false);
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [collections, setCollections] = useState<{ id: string; name: string }[]>([]);

  useFocusEffect(useCallback(() => {
    let alive = true;
    Promise.all([listDocuments(), listCollections()]).then(([docs, cols]) => {
      if (!alive) return;
      setDocuments(docs);
      setCollections(cols);
    });
    return () => { alive = false; };
  }, [libraryVersion]));

  const filtered = useMemo(() => {
    let rows = documents.filter((d) => d.name.toLowerCase().includes(query.toLowerCase()));
    if (favorites) rows = rows.filter((d) => d.favorite);
    if (collectionId === 'none') rows = rows.filter((d) => !d.collectionId);
    else if (collectionId) rows = rows.filter((d) => d.collectionId === collectionId);
    const sorted = [...rows];
    sorted.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'size') return b.size - a.size;
      if (sort === 'fileType') return a.kind.localeCompare(b.kind);
      if (sort === 'oldest') return a.importedAt - b.importedAt;
      return b.importedAt - a.importedAt;
    });
    return sorted;
  }, [documents, query, favorites, collectionId, sort]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t('documents')}</Text>
      </View>
      <Searchbar
        placeholder={t('search')}
        value={query}
        onChangeText={setQuery}
        style={[styles.search, { backgroundColor: theme.colors.surfaceVariant }]}
        inputStyle={{ color: theme.colors.onSurface }}
      />
      <SegmentedButtons
        value={view}
        onValueChange={(v) => setView(v as 'list' | 'grid')}
        buttons={[
          { value: 'list', label: t('listView'), icon: 'format-list-bulleted' },
          { value: 'grid', label: t('gridView'), icon: 'view-grid' },
        ]}
        style={styles.segment}
      />
      <View style={styles.filters}>
        <TouchableOpacity
          onPress={() => setFavorites(!favorites)}
          style={[styles.chip, { backgroundColor: favorites ? BRAND.blush : theme.colors.surfaceVariant }]}
        >
          <MaterialCommunityIcons name="star" size={15} color={favorites ? BRAND.coral : theme.colors.onSurfaceVariant} />
          <Text style={{ color: favorites ? BRAND.coral : theme.colors.onSurfaceVariant }}>{t('favorites')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push('/collections')}
          style={[styles.chip, { backgroundColor: theme.colors.surfaceVariant }]}
        >
          <Text style={{ color: theme.colors.onSurfaceVariant }}>{t('collections')} ({collections.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSort(sort === 'newest' ? 'name' : sort === 'name' ? 'size' : sort === 'size' ? 'oldest' : sort === 'oldest' ? 'fileType' : 'newest')}
          style={[styles.chip, { backgroundColor: theme.colors.surfaceVariant }]}
        >
          <Text style={{ color: theme.colors.onSurfaceVariant }}>{t(sort === 'fileType' ? 'fileType' : sort)}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.listWrap}>
        {filtered.length === 0 ? (
          <EmptyState title={t('noDocuments')} body={t('noDocumentsBody')} />
        ) : (
          <FlatList
            data={filtered}
            key={view}
            numColumns={view === 'grid' ? 2 : 1}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  view === 'grid' ? styles.gridItem : styles.row,
                  { backgroundColor: theme.colors.surfaceVariant, width: view === 'grid' ? '48%' : '100%' },
                ]}
                onPress={() => router.push(`/document/${item.id}`)}
              >
                <View style={[styles.fileBadge, { backgroundColor: item.kind === 'image' ? BRAND.mint : BRAND.blush }]}>
                  <MaterialCommunityIcons
                    name={item.kind === 'image' ? 'image-outline' : item.kind === 'docx' ? 'file-word-outline' : 'file-pdf-box'}
                    size={22}
                    color={item.kind === 'image' ? BRAND.success : BRAND.coral}
                  />
                </View>
                <View style={styles.info}>
                  <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={view === 'grid' ? 2 : 1}>{item.name}</Text>
                  <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 11 }}>
                    {formatBytes(item.size)} · {item.pageCount} {t('page').toLowerCase()} · {item.status}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id}
          />
        )}
      </View>

      <View style={styles.bottomBar}>
        <Button
          mode="contained"
          icon="upload-outline"
          onPress={() => router.push('/upload')}
          style={[styles.quickButton, styles.coralButton]}
          labelStyle={styles.quickLabel}
        >
          {t('upload')}
        </Button>
        <Button
          mode="contained"
          icon="camera-outline"
          onPress={() => router.push('/scanner')}
          style={[styles.quickButton, styles.coralButton]}
          labelStyle={styles.quickLabel}
        >
          {t('scan')}
        </Button>
      </View>
    </SafeAreaView>
  );
}

function formatBytes(size: number) {
  return size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 },
  title: { flex: 1, fontSize: 26, fontWeight: '800' },
  search: { marginHorizontal: 20, borderRadius: 18 },
  segment: { marginHorizontal: 20, marginTop: 10, backgroundColor: 'transparent' },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginTop: 8, marginBottom: 4, flexWrap: 'wrap' },
  chip: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, flexDirection: 'row', gap: 5, alignItems: 'center' },
  listWrap: { flex: 1 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 20, gap: 8 },
  bottomBar: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10 },
  quickButton: { flex: 1, borderRadius: 18 },
  coralButton: { backgroundColor: BRAND.coral },
  quickLabel: { color: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 12, gap: 12 },
  gridItem: { borderRadius: 20, padding: 12, gap: 8, marginBottom: 8 },
  fileBadge: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700' },
});
