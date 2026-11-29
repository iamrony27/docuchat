import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { renameChat } from '@/db/chats';
import { renameCollection, renameDocument } from '@/db/documents';

export default function RenameScreen() {
  const { kind, id, current } = useLocalSearchParams<{
    kind: 'chat' | 'document' | 'collection';
    id: string;
    current: string;
  }>();
  const theme = useTheme();
  const [value, setValue] = useState(current ?? '');

  const save = async () => {
    const next = value.trim();
    if (!next || !id) return;
    if (kind === 'chat') await renameChat(id, next);
    else if (kind === 'collection') await renameCollection(id, next);
    else await renameDocument(id, next);
    router.back();
  };

  const title = kind === 'chat' ? 'Rename chat' : kind === 'collection' ? 'Rename collection' : 'Rename document';

  return (
    <Screen>
      <AppBar title={title} />
      <View style={[styles.panel, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>New name</Text>
        <TextInput
          autoFocus
          value={value}
          onChangeText={setValue}
          returnKeyType="done"
          onSubmitEditing={save}
          placeholderTextColor={theme.colors.onSurfaceVariant}
          style={[styles.input, { color: theme.colors.onSurface, borderColor: theme.colors.onSurfaceVariant }]}
        />
      </View>
      <Button mode="contained" onPress={save} disabled={!value.trim()} style={styles.button}>
        Save
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 22, padding: 18, marginTop: 14 },
  label: { fontSize: 13, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  button: { borderRadius: 18, marginTop: 20 },
});
