import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BRAND } from '@/config/brand';
import type { ProcessingStatus } from '@/core/types';
import { getStats } from '@/db/documents';
import { listJobs } from '@/db/jobs';
import { useApp } from '@/state/AppContext';

const STAGE_LABELS: Partial<Record<ProcessingStatus, string>> = {
  queued: 'Waiting in queue',
  validating: 'Validating',
  extracting: 'Extracting text',
  ocr: 'Recognizing text',
  chunking: 'Organizing text',
  embedding: 'Building embeddings',
};

const POLL_MS = 1000;

/** Global indexing status – mounted once above the navigator so it survives screen changes. */
export function ProcessingBanner() {
  const insets = useSafeAreaInsets();
  const { libraryVersion } = useApp();
  const ribbonRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastIndexed = useRef<number | null>(null);
  const [pending, setPending] = useState(0);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<ProcessingStatus | null>(null);
  const [completed, setCompleted] = useState(false);
  const hadPending = useRef(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [stats, jobs] = await Promise.all([getStats(), listJobs()]);
        if (!alive) return;

        setPending(stats.pending);
        const active = jobs.filter((job) => job.stage !== 'indexed' && job.stage !== 'failed');
        setStage(active[0]?.stage ?? null);
        // Only the in-flight job reflects live progress. Finished jobs stay in the
        // table with progress 1 and would otherwise pin the bar at 100%.
        const pct = active.length
          ? active.reduce((sum, job) => sum + Math.min(1, Math.max(0, job.progress)), 0) / active.length
          : 0;
        setProgress(pct);

        if (stats.pending > 0) {
          hadPending.current = true;
          setCompleted(false);
        } else if (
          hadPending.current ||
          (lastIndexed.current !== null && stats.indexed > lastIndexed.current)
        ) {
          hadPending.current = false;
          setCompleted(true);
          if (ribbonRef.current) clearTimeout(ribbonRef.current);
          ribbonRef.current = setTimeout(() => { if (alive) setCompleted(false); }, 5000);
        }
        lastIndexed.current = stats.indexed;
      } catch {
        // A status refresh must never break the app.
      }
    };

    void load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
      if (ribbonRef.current) clearTimeout(ribbonRef.current);
    };
  }, [libraryVersion]);

  if (!pending && !completed) return null;

  return (
    <View pointerEvents="none" style={[styles.wrap, { paddingTop: insets.top }]}>
      {pending > 0 ? (
        <View style={styles.banner}>
          <ActivityIndicator size="small" color="#FFFFFF" />
          <View style={styles.text}>
            <Text style={styles.title}>
              Indexing {pending} document{pending === 1 ? '' : 's'}…
            </Text>
            <Text style={styles.sub}>{stage ? STAGE_LABELS[stage] ?? stage : 'Waiting to start'}</Text>
          </View>
          <Text style={styles.percent}>{Math.round(progress * 100)}%</Text>
          <ProgressBar progress={progress} color={BRAND.coral} style={styles.progress} />
        </View>
      ) : (
        <View style={[styles.banner, styles.done]}>
          <MaterialCommunityIcons name="check-circle" size={18} color="#FFFFFF" />
          <Text style={styles.title}>All documents indexed</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  banner: {
    backgroundColor: BRAND.navy,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { flex: 1 },
  title: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  sub: { color: '#C9D5EE', fontSize: 11, marginTop: 2 },
  percent: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  progress: { position: 'absolute', left: 14, right: 14, bottom: 4, height: 3, borderRadius: 2, backgroundColor: '#2A3E63' },
  done: { backgroundColor: BRAND.success, minHeight: 44 },
});
