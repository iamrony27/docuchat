import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Searchbar, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { createChat, deleteChat, listChats, searchChats } from '@/db/chats';
import type { ChatRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function ChatHistory() {
  const theme = useTheme();
  const { t } = useApp();
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [query, setQuery] = useState('');
  const load = useCallback(() => {
    (query ? searchChats(query) : listChats()).then(setChats);
  }, [query]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar title={t('chatHistory')} />
      <Searchbar placeholder={t('search')} value={query} onChangeText={setQuery} style={styles.search} />
      <FlatList
        data={chats}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(`/chat/${item.id}`)}
            onLongPress={() => Alert.alert(t('delete'), item.title, [
              { text: t('cancel'), style: 'cancel' },
              { text: t('delete'), style: 'destructive', onPress: () => deleteChat(item.id).then(load) },
            ])}
          >
            <MaterialCommunityIcons name="chat-outline" size={20} color="#7955B8" />
            <View style={styles.info}>
              <Text style={[styles.title, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.title}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }} numberOfLines={1}>
                {item.lastMessage || t('noChatsBody')}
              </Text>
            </View>
            <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 11 }}>
              {new Date(item.updatedAt).toLocaleDateString()}
            </Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 40 }}>{t('noChats')}</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12 },
  search: { borderRadius: 18, marginTop: 10 },
  list: { paddingTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 14, marginBottom: 8 },
  info: { flex: 1 },
  title: { fontWeight: '700' },
});
