import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Button, useTheme } from 'react-native-paper';
import { BRAND } from '@/config/brand';
import { useApp } from '@/state/AppContext';

/** App-styled replacement for the three native cloud-consent Alert buttons. */
export function ConsentDialog() {
  const { consentPrompt, answerConsentPrompt, t } = useApp();
  const theme = useTheme();

  if (!consentPrompt) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => { void answerConsentPrompt('off'); }}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Dismiss"
          onPress={() => { void answerConsentPrompt('off'); }}
        />
        <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <View style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceVariant }]}>
            <MaterialCommunityIcons name="cloud-lock-outline" size={30} color={BRAND.coral} />
          </View>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>
            {t('cloudConsentTitle')}
          </Text>
          <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>
            {consentPrompt.body}
          </Text>

          <Button
            mode="contained"
            icon="cloud-upload-outline"
            onPress={() => { void answerConsentPrompt('once'); }}
            style={styles.button}
            contentStyle={styles.buttonContent}
            labelStyle={styles.primaryLabel}
          >
            {t('allowOnce')}
          </Button>
          <Button
            mode="outlined"
            icon="check-circle-outline"
            onPress={() => { void answerConsentPrompt('always'); }}
            style={[styles.button, styles.outlined]}
            contentStyle={styles.buttonContent}
            labelStyle={styles.outlineLabel}
          >
            {t('alwaysAllow')}
          </Button>
          <Button
            mode="text"
            onPress={() => { void answerConsentPrompt('off'); }}
            style={styles.button}
            labelStyle={styles.textLabel}
          >
            {t('keepLocal')}
          </Button>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(7, 22, 50, 0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 28,
    padding: 24,
    alignItems: 'stretch',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 21, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, marginBottom: 22 },
  button: { borderRadius: 18, marginTop: 10 },
  buttonContent: { height: 50 },
  outlined: { borderColor: BRAND.coral },
  primaryLabel: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  outlineLabel: { color: BRAND.coral, fontWeight: '800', fontSize: 15 },
  textLabel: { color: BRAND.muted, fontWeight: '800', fontSize: 14 },
});
