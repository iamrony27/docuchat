import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useTheme } from 'react-native-paper';
import { BRAND } from '@/config/brand';
import { BrandMark } from '@/components/BrandMark';
import { useApp } from '@/state/AppContext';

export default function SplashScreen() {
  const { ready, onboarded, t } = useApp();
  const theme = useTheme();

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      router.replace(onboarded ? '/(tabs)/home' : '/onboarding');
    }, 2200);
    return () => clearTimeout(timer);
  }, [ready, onboarded]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.blobTop, { backgroundColor: '#E7E7FF' }]} />
      <View style={[styles.blobBottom, { backgroundColor: '#FFE4DE' }]} />
      <View style={styles.center}>
        <Animated.View entering={FadeInDown.duration(700).springify()}>
          <BrandMark size={168} />
        </Animated.View>
        <Animated.Text
          entering={FadeInUp.delay(180).duration(600)}
          style={[styles.name, { color: BRAND.navy }]}
        >
          {t('appName')}
        </Animated.Text>
        <Animated.Text
          entering={FadeInUp.delay(300).duration(600)}
          style={[styles.tagline, { color: theme.colors.onSurfaceVariant }]}
        >
          {t('tagline')}
        </Animated.Text>
      </View>
      <View style={styles.dots}>
        <View style={[styles.dot, { backgroundColor: '#C9C9F5' }]} />
        <View style={[styles.dot, styles.activeDot, { backgroundColor: BRAND.coral }]} />
        <View style={[styles.dot, { backgroundColor: '#C9C9F5' }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  blobTop: { position: 'absolute', width: 380, height: 380, borderRadius: 190, top: -210, right: -140 },
  blobBottom: { position: 'absolute', width: 440, height: 360, borderRadius: 180, bottom: -230, left: -160 },
  center: { alignItems: 'center', zIndex: 1 },
  name: { fontSize: 34, fontWeight: '800', marginTop: 18 },
  tagline: { fontSize: 15, marginTop: 6 },
  dots: { flexDirection: 'row', gap: 8, position: 'absolute', bottom: 78 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  activeDot: { width: 20 },
});
