import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/BrandMark';
import { BRAND } from '@/config/brand';
import type { TranslationKey } from '@/localization';
import { useApp } from '@/state/AppContext';

interface Slide {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  color: string;
  /** Topic-specific icon so each step is recognizable at a glance. */
  icon: string;
  pointsKey?: TranslationKey;
  terms?: boolean;
}

const SLIDES: Slide[] = [
  {
    titleKey: 'onboard1Title', bodyKey: 'onboard1Body', color: BRAND.blush,
    icon: 'file-document-plus-outline',
  },
  {
    titleKey: 'onboard2Title', bodyKey: 'onboard2Body', color: BRAND.sky,
    icon: 'text-search',
  },
  {
    titleKey: 'onboard3Title', bodyKey: 'onboard3Body', color: BRAND.lavender,
    icon: 'database-outline',
  },
  {
    titleKey: 'onboard4Title', bodyKey: 'onboard4Body', color: BRAND.mint,
    icon: 'comment-question-outline',
  },
  {
    titleKey: 'onboard5Title', bodyKey: 'onboard5Body', color: BRAND.butter,
    icon: 'shield-lock-outline',
  },
  {
    titleKey: 'onboard6Title', bodyKey: 'onboard6Body', pointsKey: 'onboard6Points',
    color: BRAND.mint, icon: 'lightbulb-outline',
  },
  {
    titleKey: 'onboard7Title', bodyKey: 'onboard7Body', pointsKey: 'onboard7Points',
    color: BRAND.sky, icon: 'cog-outline',
  },
  {
    titleKey: 'onboard8Title', bodyKey: 'onboard8Body',
    color: BRAND.blush, icon: 'shield-check-outline', terms: true,
  },
];

export default function Onboarding() {
  const { t, completeOnboarding, setUserName } = useApp();
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const [enteringName, setEnteringName] = useState(false);
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const slideKey = useRef(0);
  const slide = SLIDES[index];
  const isTermsSlide = Boolean(slide.terms);

  const finish = async (finalName?: string) => {
    if (finalName) await setUserName(finalName);
    await completeOnboarding();
    router.replace('/(tabs)/home');
  };

  const next = () => {
    if (index === SLIDES.length - 1) {
      if (!agreed) return;
      setEnteringName(true);
    } else {
      setIndex(index + 1);
    }
  };

  if (enteringName) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <View style={styles.top}>
          <BrandMark size={42} />
          <Button onPress={() => finish()}>{t('skip')}</Button>
        </View>
        <KeyboardAvoidingView
          style={styles.nameContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.nameScrollView}
            contentContainerStyle={styles.nameScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.orb, styles.nameOrb, { backgroundColor: BRAND.sky }]}>
              <MaterialCommunityIcons name="account-edit-outline" size={78} color={BRAND.navy} />
            </View>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t('nameTitle')}</Text>
            <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t('nameBody')}</Text>
            <TextInput
              autoFocus
              value={name}
              onChangeText={setName}
              placeholder={t('namePlaceholder')}
              placeholderTextColor={theme.colors.onSurfaceVariant}
              returnKeyType="done"
              onSubmitEditing={() => { if (name.trim()) void finish(name); }}
              style={[styles.nameInput, { color: theme.colors.onSurface, backgroundColor: theme.colors.surfaceVariant }]}
            />
            <Button
              mode="contained"
              disabled={!name.trim()}
              onPress={() => finish(name)}
              style={styles.button}
              contentStyle={styles.buttonContent}
            >
              {t('continueButton')}
            </Button>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={styles.top}>
        <BrandMark size={42} />
        <Button onPress={() => finish()}>{t('skip')}</Button>
      </View>

      <Animated.View
        key={slideKey.current++}
        entering={FadeInRight.duration(320)}
        exiting={FadeOutLeft.duration(180)}
        style={styles.slide}
      >
        <View style={[styles.orb, { backgroundColor: slide.color }]}>
          <MaterialCommunityIcons name={slide.icon as any} size={92} color={BRAND.navy} />
        </View>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t(slide.titleKey)}</Text>
        <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t(slide.bodyKey)}</Text>

        {slide.pointsKey ? (
          <View style={styles.points}>
            {t(slide.pointsKey).split('\n').map((line) => (
              <Text key={line} style={[styles.point, { color: theme.colors.onSurface }]}>{line}</Text>
            ))}
          </View>
        ) : null}

        {isTermsSlide ? (
          <View style={[styles.termsBox, { backgroundColor: theme.dark ? '#4A2420' : BRAND.blush }]}>
            <Text style={[styles.termsTitle, { color: theme.dark ? '#FFDAD3' : BRAND.navy }]}>{t('termsTitle')}</Text>
            <Text style={[styles.termsText, { color: theme.colors.onSurfaceVariant }]}>{t('termsText')}</Text>
            <Button
              mode="text"
              onPress={() => setAgreed(!agreed)}
              icon={agreed ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
              textColor={agreed ? (theme.dark ? '#5FD3A8' : BRAND.success) : theme.colors.onSurfaceVariant}
              accessibilityState={{ checked: agreed }}
            >
              {t('agreeTerms')}
            </Button>
            {!agreed ? (
              <Text style={[styles.termsHint, { color: BRAND.danger }]}>{t('agreeRequired')}</Text>
            ) : null}
          </View>
        ) : null}
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.progress}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i === index ? BRAND.coral : '#D6DAE6' }]} />
          ))}
        </View>
        <Button
          mode="contained"
          disabled={isTermsSlide && !agreed}
          onPress={next}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          {index === SLIDES.length - 1 ? t('continueButton') : t('next')}
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  nameContainer: { flex: 1 },
  nameScrollView: { flex: 1 },
  nameScrollContent: { flexGrow: 1, justifyContent: 'flex-start', alignItems: 'center', paddingTop: 8, paddingBottom: 32 },
  nameOrb: { width: 132, height: 132, borderRadius: 66, marginBottom: 16 },
  nameInput: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    width: '100%',
    marginTop: 18,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  slide: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  orb: { width: 180, height: 180, borderRadius: 90, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  title: { fontSize: 23, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 340 },
  points: { marginTop: 16, alignSelf: 'stretch', maxWidth: 360 },
  point: { fontSize: 14, lineHeight: 25 },
  termsBox: { marginTop: 14, alignSelf: 'stretch', maxWidth: 360, borderRadius: 20, padding: 14 },
  termsTitle: { fontSize: 14, fontWeight: '800' },
  termsText: { fontSize: 12, lineHeight: 18, marginTop: 6 },
  termsHint: { fontSize: 11, textAlign: 'center' },
  bottom: { gap: 16 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  button: { borderRadius: 18 },
  buttonContent: { height: 52 },
});
