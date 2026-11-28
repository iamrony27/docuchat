import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';

export default function ScannerScreen() {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [pages, setPages] = useState<string[]>([]);

  const systemScan = async () => {
    try {
      const result = await CameraView.scanDocumentAsync({ requestPdf: true });
      if (!result) return;
      const captured = [...result.pages, ...(result.pdfUri ? [result.pdfUri] : [])];
      if (!captured.length) return;
      router.push({ pathname: '/scanner-editor', params: { pages: JSON.stringify(captured) } });
    } catch (error) {
      Alert.alert('Scanner unavailable', error instanceof Error ? error.message : String(error));
    }
  };

  const capture = async () => {
    if (!cameraRef.current) return;
    const picture = await cameraRef.current.takePictureAsync({ quality: 0.85, imageType: 'jpg' });
    setPages((prev) => [...prev, picture.uri]);
  };

  if (!permission) return <Screen><Text>Requesting camera permission…</Text></Screen>;
  if (!permission.granted) {
    return (
      <Screen>
        <AppBar title="Scan document" />
        <Text style={{ color: theme.colors.onSurface }}>Camera access is needed to scan documents.</Text>
        <Button mode="contained" onPress={requestPermission} style={styles.button}>Allow camera</Button>
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <AppBar title="Scan document" />
      <View style={styles.preview}>
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
        <View style={styles.frame} />
      </View>
      <Text style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
        Use the system document scanner for automatic edge detection and cropping, or capture pages manually.
      </Text>
      <Button mode="contained" icon="scan-helper" onPress={systemScan} style={styles.button}>
        Scan with edge detection
      </Button>
      <View style={styles.row}>
        <TouchableOpacity style={styles.shutter} onPress={capture}>
          <MaterialCommunityIcons name="camera" size={30} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.count}>
          <Text style={{ color: theme.colors.onSurface, fontWeight: '700' }}>{pages.length} page(s)</Text>
          <Button
            onPress={() => router.push({ pathname: '/scanner-editor', params: { pages: JSON.stringify(pages) } })}
            disabled={!pages.length}
          >
            Review
          </Button>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { height: 380, borderRadius: 28, overflow: 'hidden', marginBottom: 12, backgroundColor: '#111827' },
  frame: { position: 'absolute', top: 70, left: 30, right: 30, bottom: 70, borderWidth: 0 },
  hint: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  button: { borderRadius: 18, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  shutter: { width: 66, height: 66, borderRadius: 33, backgroundColor: BRAND.coral, alignItems: 'center', justifyContent: 'center' },
  count: { flex: 1 },
});
