import { router, useFocusEffect } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { createChat, listChats } from '@/db/chats';
import type { ChatRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function ChatTab() {
  const theme = useTheme();
  const { t, libraryVersion } = useApp();
  const [chats, setChats] = useState<ChatRecord[]>([]);

  useFocusEffect(useCallback(() => {
    let alive = true;
    listChats().then((rows) => { if (alive) setChats(rows); });
    return () => { alive = false; };
  }, [libraryVersion]));

  const startChat = async () => {
    const id = await createChat('New chat');
    router.push(`/chat/${id}`);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t('chat')}</Text>
        <IconButton icon="history" onPress={() => router.push('/chat-history')} />
      </View>

      {chats.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState title={t('noChats')} body={t('noChatsBody')} />
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
              onPress={() => router.push(`/chat/${item.id}`)}
            >
              <View style={styles.avatar}>
                <MaterialCommunityIcons name="chat-outline" size={21} color="#7955B8" />
              </View>
              <View style={styles.info}>
                <Text style={[styles.chatTitle, { color: theme.colors.onSurface }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.snippet, { color: theme.colors.onSurfaceVariant }]} numberOfLines={2}>
                  {item.lastMessage || t('noChatsBody')}
                </Text>
              </View>
              <Text style={[styles.date, { color: theme.colors.onSurfaceVariant }]}>
                {formatDate(item.updatedAt)}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}

      <View style={styles.bottom}>
        <Button
          mode="contained"
          icon="plus"
          onPress={startChat}
          style={styles.newChat}
          contentStyle={styles.newChatContent}
          labelStyle={styles.newChatLabel}
        >
          {t('newChat')}
        </Button>
      </View>
    </SafeAreaView>
  );
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { day: '2-digit', month: 'short' });
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  title: { fontSize: 26, fontWeight: '800' },
  emptyWrap: { flex: 1, justifyContent: 'center' },
  list: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 14, marginBottom: 8, gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E7E7FF' },
  info: { flex: 1 },
  chatTitle: { fontSize: 15, fontWeight: '800' },
  snippet: { fontSize: 12, marginTop: 3, lineHeight: 17 },
  date: { fontSize: 11, alignSelf: 'flex-start' },
  bottom: { paddingHorizontal: 20, paddingBottom: 8, paddingTop: 6 },
  newChat: { borderRadius: 18 },
  newChatContent: { height: 50 },
  newChatLabel: { color: '#2A0B05', fontWeight: '800' },
});
