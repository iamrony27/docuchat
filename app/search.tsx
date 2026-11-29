import { router } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Searchbar, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { retrieve } from '@/core/retrieval/hybrid';
import type { RetrievalResult } from '@/core/types';

export default function GlobalSearch() {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<RetrievalResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    if (!query.trim()) { setResults([]); setError(''); return; }
    setLoading(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const rows = await retrieve(query, { topK: 30 });
        if (alive) setResults(rows);
      } catch (err) {
        if (alive) {
          setResults([]);
          setError(err instanceof Error ? err.message : 'Search failed.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);

  return (
    <Screen scroll={false}>
      <AppBar title="Search" />
      <Searchbar
        autoFocus
        placeholder="Search across all documents…"
        value={query}
        onChangeText={setQuery}
        style={[styles.search, { backgroundColor: theme.colors.surfaceVariant }]}
      />
      {loading ? <Text style={styles.hint}>Searching…</Text> : null}
      {!loading && error ? <Text style={[styles.hint, { color: BRAND.danger }]}>{error}</Text> : null}
      {!loading && !error && query && results.length === 0 ? <Text style={styles.hint}>No results found.</Text> : null}
      <FlatList
        data={results}
        keyExtractor={(item) => item.chunkId}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.result, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(`/document/${item.documentId}`)}
          >
            <View style={styles.resultHead}>
              <MaterialCommunityIcons name="file-document-outline" size={18} color={BRAND.coral} />
              <Text style={[styles.file, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.documentName}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 11 }}>p.{item.pageNumber}</Text>
            </View>
            <Text style={[styles.excerpt, { color: theme.colors.onSurfaceVariant }]} numberOfLines={4}>{item.excerpt}</Text>
          </TouchableOpacity>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { borderRadius: 18, marginBottom: 12 },
  hint: { textAlign: 'center', marginTop: 30, opacity: 0.7 },
  list: { paddingBottom: 24 },
  result: { borderRadius: 20, padding: 14, marginBottom: 10 },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  file: { flex: 1, fontSize: 14, fontWeight: '800' },
  excerpt: { fontSize: 13, lineHeight: 19, marginTop: 8 },
});
