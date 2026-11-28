import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, useTheme, type MD3Theme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { answerQuestion } from '@/core/rag/engine';
import { titleFromQuestion } from '@/core/rag/prompt';
import { enqueueIndexing } from '@/core/jobs/backgroundIndexer';
import { getCloudConsent, setCloudConsent } from '@/core/security/consent';
import { isSupported, persistFile } from '@/core/storage/files';
import { findByHash, insertDocument } from '@/db/documents';
import { getChat, insertMessage, listMessages, renameChat } from '@/db/chats';
import { saveFeedback, saveLearnedFact } from '@/db/learning';
import type { ChatMessageRecord, DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function ChatConversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, refreshLibrary, userName } = useApp();
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [rootHeight, setRootHeight] = useState(0);
  const baselineHeight = useRef(0);
  const [title, setTitle] = useState('Chat');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Keep the newest message pinned to the bottom, including when the keyboard resizes the list.
  useEffect(() => {
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 80);
    return () => clearTimeout(timer);
  }, [messages, sending, keyboardHeight]);

  const load = useCallback(() => {
    if (!id) return;
    listMessages(id).then(setMessages);
    getChat(id).then((chat) => setTitle(chat?.title ?? 'Chat'));
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const send = async () => {
    const question = input.trim();
    if (!question || sending || !id) return;
    setInput('');
    Keyboard.dismiss();
    setSending(true);
    const userMessage: ChatMessageRecord = {
      id: `msg_${Date.now()}`,
      chatId: id,
      role: 'user',
      content: question,
      citations: [],
      grounded: true,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, userMessage]);
    await insertMessage(userMessage);
    if (title === 'New chat') {
      const nextTitle = titleFromQuestion(question);
      setTitle(nextTitle);
      await renameChat(id, nextTitle);
    }
    try {
      const consent = await getCloudConsent();
      if (consent === 'off') {
        const granted = await new Promise<boolean>((resolve) => {
          Alert.alert(t('cloudConsentTitle'), `${t('cloudConsentBody')}\n\n${t('notFound')}`, [
            { text: t('keepLocal'), style: 'cancel', onPress: () => resolve(false) },
            { text: t('allowOnce'), onPress: async () => { await setCloudConsent('once'); resolve(true); } },
            { text: t('alwaysAllow'), onPress: async () => { await setCloudConsent('always'); resolve(true); } },
          ]);
        });
      }
      const result = await answerQuestion({ question, chatId: id, userName });
      setMessages((prev) => [...prev, result.message]);
      refreshLibrary();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (error) {
      Alert.alert('Answer failed', error instanceof Error ? error.message : String(error));
    } finally { setSending(false); }
  };

  const attachFile = async () => {
    if (attaching) return;
    try {
      const result = await getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const assets = result.assets.filter((asset) =>
        isSupported(asset.name ?? 'document', asset.mimeType ?? undefined)
      );
      if (!assets.length) {
        Alert.alert('Unsupported file', 'Choose a PDF, JPG, PNG, WEBP or DOCX file.');
        return;
      }

      setAttaching(true);
      const docs: DocumentRecord[] = [];
      let duplicates = 0;
      for (const asset of assets) {
        const stored = await persistFile(asset.uri, asset.name ?? 'document');
        if (await findByHash(stored.sha256)) {
          duplicates += 1;
          continue;
        }
        docs.push({
          id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          name: stored.name,
          originalName: asset.name ?? stored.name,
          uri: stored.uri,
          kind: isSupported(stored.name) ? (stored.name.toLowerCase().endsWith('.pdf') ? 'pdf' : stored.name.toLowerCase().endsWith('.docx') ? 'docx' : 'image') : 'unknown',
          mimeType: asset.mimeType ?? 'application/octet-stream',
          size: stored.size,
          sha256: stored.sha256,
          pageCount: 0,
          importedAt: Date.now(),
          status: 'queued',
          favorite: 0,
          textLength: 0,
        });
      }
      for (const doc of docs) await insertDocument(doc);
      refreshLibrary();

      if (!docs.length) {
        Alert.alert('Nothing to add', 'Those files are already in your knowledge base.');
        return;
      }

      const useCloud = await new Promise<boolean>((resolve) => {
        Alert.alert(t('cloudConsentTitle'), `${t('cloudConsentBody')}\n\n${docs.length} file(s) selected.`, [
          { text: t('keepLocal'), style: 'cancel', onPress: () => resolve(false) },
          { text: t('allowOnce'), onPress: async () => { await setCloudConsent('once'); resolve(true); } },
          { text: t('alwaysAllow'), onPress: async () => { await setCloudConsent('always'); resolve(true); } },
        ]);
      });

      void enqueueIndexing(docs.map((doc) => doc.id), { allowCloudOcr: useCloud });
    } catch (error) {
      Alert.alert('Could not add file', error instanceof Error ? error.message : String(error));
    } finally {
      setAttaching(false);
    }
  };

  return (
    <Screen scroll={false} edges={['top']}>
      <View
        style={[
          styles.chatRoot,
          {
            paddingBottom: keyboardHeight > 0
              ? (baselineHeight.current > 0 && rootHeight < baselineHeight.current - 40
                  ? insets.bottom + 56
                  : keyboardHeight + 16)
              : insets.bottom,
          },
        ]}
        onLayout={(event) => {
          const height = event.nativeEvent.layout.height;
          if (keyboardHeight === 0) baselineHeight.current = height;
          setRootHeight(height);
        }}
      >
      <AppBar
        title={title}
        right={
          <IconButton
            icon="pencil-outline"
            accessibilityLabel="Rename chat"
            onPress={() => router.push({ pathname: '/rename', params: { kind: 'chat', id: id ?? '', current: title } })}
          />
        }
      />
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item, index }) => (
          <MessageBubble
            message={item}
            question={messages.slice(0, index).reverse().find((m) => m.role === 'user')?.content ?? ''}
          />
        )}
        ListFooterComponent={sending ? <TypingIndicator theme={theme} /> : undefined}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="robot-outline" size={48} color={BRAND.coral} />
            <Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 10 }}>
              Ask a question about your documents in English, Bengali or Hindi.
            </Text>
          </View>
        }
      />
      <View style={[
        styles.inputBar,
        { backgroundColor: theme.dark ? theme.colors.surfaceVariant : BRAND.lavender },
      ]}>
        <IconButton
          icon="plus"
          accessibilityLabel="Add a file"
          disabled={attaching}
          onPress={attachFile}
        />
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('askPlaceholder')}
          placeholderTextColor={theme.colors.onSurfaceVariant}
          style={[styles.input, { color: theme.colors.onSurface }]}
          returnKeyType="send"
          onSubmitEditing={send}
        />
        <TouchableOpacity onPress={send} disabled={sending || !input.trim()} style={[styles.send, { backgroundColor: sending ? '#B9C0CF' : BRAND.coral }]}>
          <MaterialCommunityIcons name={sending ? 'loading' : 'arrow-right'} size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      </View>
    </Screen>
  );
}

async function shareAnswer(text: string) {
  if (!(await Sharing.isAvailableAsync())) return;
  const file = new File(Paths.cache, `docuchat-answer-${Date.now()}.txt`);
  try {
    await file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/plain', dialogTitle: 'Share answer' });
  } finally {
    try { file.delete(); } catch { /* temp file cleanup is best effort */ }
  }
}

function TypingIndicator({ theme }: { theme: MD3Theme }) {
  const dots = useMemo(
    () => [new Animated.Value(0.35), new Animated.Value(0.35), new Animated.Value(0.35)],
    []
  );

  useEffect(() => {
    const loops = dots.map((dot, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 140),
          Animated.timing(dot, { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.35, duration: 280, useNativeDriver: true }),
          Animated.delay(420),
        ])
      )
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [dots]);

  return (
    <View style={[styles.bubbleWrap, styles.aiWrap]}>
      <View
        style={[
          styles.bubble,
          styles.typingBubble,
          { backgroundColor: theme.dark ? '#1A2A48' : '#EEF2FA' },
        ]}
      >
        {dots.map((dot, index) => (
          <Animated.View
            key={index}
            style={[styles.typingDot, { backgroundColor: theme.colors.onSurfaceVariant, opacity: dot }]}
          />
        ))}
      </View>
    </View>
  );
}

function MessageBubble({ message, question }: { message: ChatMessageRecord; question?: string }) {
  const theme = useTheme();
  const { t } = useApp();
  const [teaching, setTeaching] = useState(false);
  const [correction, setCorrection] = useState('');
  const [notice, setNotice] = useState('');
  const isUser = message.role === 'user';

  const acknowledge = async (rating: 1 | -1) => {
    await saveFeedback(message.id, rating);
    if (rating === 1) setNotice(t('helpful'));
    else {
      setTeaching(true);
      setNotice('');
    }
  };

  const saveCorrection = async () => {
    const answer = correction.trim();
    if (!answer) return;
    const source = message.citations[0];
    await saveLearnedFact({
      question: question || message.content,
      answer,
      documentId: source?.documentId,
      documentName: source?.documentName,
      pageNumber: source?.pageNumber,
      chunkId: undefined,
    });
    await saveFeedback(message.id, -1);
    setCorrection('');
    setTeaching(false);
    setNotice(t('correctionSaved'));
  };

  return (
    <View style={[styles.bubbleWrap, isUser ? styles.userWrap : styles.aiWrap]}>
      <View style={[
        styles.bubble,
        {
          backgroundColor: isUser
            ? (theme.dark ? BRAND.coralDark : BRAND.blush)
            : (theme.dark ? '#1A2A48' : '#EEF2FA'),
        },
      ]}>
        <Text style={{
          color: isUser && theme.dark ? '#FFFFFF' : theme.colors.onSurface,
          lineHeight: 21,
        }}>
          {message.content}
        </Text>
        {!isUser && message.citations.length > 0 ? (
          <View style={styles.citations}>
            <Text style={[styles.citationTitle, { color: theme.colors.onSurfaceVariant }]}>{t('sources')}</Text>
            {message.citations.map((c, index) => (
              <TouchableOpacity
                key={`${c.documentId}-${c.pageNumber}-${index}`}
                style={[styles.citation, { backgroundColor: theme.colors.surface }]}
                onPress={() => router.push(`/document/${c.documentId}`)}
              >
                <MaterialCommunityIcons name="file-pdf-box" size={16} color={BRAND.coral} />
                <Text style={{ color: theme.colors.onSurface, fontSize: 12, flex: 1 }} numberOfLines={1}>
                  {c.documentName} · {t('page')} {c.pageNumber}
                </Text>
                <MaterialCommunityIcons name="open-in-new" size={14} color={theme.colors.onSurfaceVariant} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        {!isUser ? (
          <View style={styles.messageActions}>
            <IconButton icon="content-copy" size={16} onPress={() => Clipboard.setStringAsync(message.content)} />
            <IconButton
              icon="share-variant"
              size={16}
              onPress={() => { void shareAnswer(message.content); }}
            />
            <IconButton icon="thumb-up-outline" size={16} onPress={() => acknowledge(1)} />
            <IconButton icon="thumb-down-outline" size={16} onPress={() => acknowledge(-1)} />
            <IconButton icon="school-outline" size={16} onPress={() => setTeaching(!teaching)} />
          </View>
        ) : null}
        {!isUser && teaching ? (
          <View style={styles.teachBox}>
            <Text style={[styles.teachHint, { color: theme.colors.onSurfaceVariant }]}>{t('teachHint')}</Text>
            <TextInput
              multiline
              value={correction}
              onChangeText={setCorrection}
              placeholder={t('correctAnswer')}
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={[styles.teachInput, { color: theme.colors.onSurface, backgroundColor: theme.colors.surface }]}
            />
            <Button mode="contained" disabled={!correction.trim()} onPress={saveCorrection} style={styles.teachSave}>
              {t('saveCorrection')}
            </Button>
          </View>
        ) : null}
        {notice ? <Text style={[styles.notice, { color: BRAND.success }]}>{notice}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, marginTop: 8 },
  listContent: { paddingBottom: 16 },
  chatRoot: { flex: 1 },
  bubbleWrap: { marginVertical: 6, paddingHorizontal: 4 },
  userWrap: { alignItems: 'flex-end' },
  aiWrap: { alignItems: 'flex-start' },
  bubble: { maxWidth: '90%', borderRadius: 20, padding: 14 },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 18 },
  typingDot: { width: 7, height: 7, borderRadius: 4 },
  citations: { marginTop: 12, gap: 6 },
  citationTitle: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  citation: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, padding: 8 },
  messageActions: { flexDirection: 'row', marginTop: 4, marginLeft: -8, flexWrap: 'wrap' },
  teachBox: { marginTop: 8, gap: 6 },
  teachHint: { fontSize: 12 },
  teachInput: { borderRadius: 14, padding: 10, minHeight: 66, fontSize: 13 },
  teachSave: { borderRadius: 14, alignSelf: 'flex-start' },
  notice: { fontSize: 12, marginTop: 6 },
  inputBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, paddingHorizontal: 6, marginTop: 6, marginBottom: 8 },
  input: { flex: 1, minHeight: 44, maxHeight: 110, fontSize: 14 },
  send: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 90, paddingHorizontal: 30 },
});
