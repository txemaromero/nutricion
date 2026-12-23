import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';

import { AppDialog } from '@/components/AppDialog';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { ProductResultCard } from '@/components/ProductResultCard';
import { Screen } from '@/components/Screen';
import { SpeakButton } from '@/components/SpeakButton';
import { TextField } from '@/components/TextField';
import type { BarcodeType } from '@/domain/product/barcode';
import { SEED_CATALOG, useCatalog } from '@/hooks/useCatalog';
import { useOnline } from '@/hooks/useOnline';
import { useScan } from '@/hooks/useScan';
import { t } from '@/i18n';
import { verdictSpeech } from '@/services/speech/verdictSpeech';
import { colors, minTouchSize, radius, spacing } from '@/theme';

export const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e'];

/**
 * Captura (prototype v2): explanation, camera viewfinder with guide frame,
 * torch and manual entry, and the result card on this same screen.
 */
export function ScanScreen() {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const online = useOnline();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const { state, scan, reset } = useScan();
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Bring the result (or the message) into view: it is below the camera.
  useEffect(() => {
    if (state.status !== 'idle' && state.status !== 'loading') {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [state.status]);

  // The camera pauses while a code is processed or a result is shown.
  const paused = state.status !== 'idle' && state.status !== 'invalid';
  const cameraUsable = permission?.granted === true && !cameraError;

  const onBarcode = ({ data, type }: BarcodeScanningResult) => {
    if (paused) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    void scan(data, type as BarcodeType);
  };

  const submitManual = () => {
    setManualOpen(false);
    void scan(manualCode);
  };

  const scanAgain = () => {
    setManualCode('');
    reset();
  };

  return (
    <Screen testID="screen-scan" scrollRef={scrollRef}>
      <AppText variant="title" center>
        {t('scan.title')}
      </AppText>
      <AppText center>{t('scan.intro')}</AppText>

      {!online ? (
        <Banner tone="warning" message={t('scan.offline')} testID="banner-offline" />
      ) : null}

      <View style={styles.viewfinder} accessible accessibilityLabel={t('scan.viewfinderA11y')}>
        {!permission ? (
          <ActivityIndicator size="large" color={colors.onButton} />
        ) : cameraUsable && focused ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            active={!paused}
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
            onBarcodeScanned={paused ? undefined : onBarcode}
            onMountError={() => setCameraError(true)}
            testID="camera"
          />
        ) : (
          <View style={styles.cameraMessage}>
            <Ionicons name="camera-outline" size={48} color={colors.onButton} />
            <AppText center style={styles.cameraText}>
              {permission && !permission.granted
                ? t('scan.cameraPermissionText')
                : t('scan.noCamera')}
            </AppText>
          </View>
        )}
        {cameraUsable ? <View style={styles.frame} pointerEvents="none" /> : null}
        {cameraUsable ? (
          <Pressable
            onPress={() => setTorch((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={torch ? t('scan.torchOff') : t('scan.torchOn')}
            style={styles.torch}
            testID="btn-torch"
          >
            <Ionicons
              name={torch ? 'flashlight' : 'flashlight-outline'}
              size={28}
              color={colors.onButton}
            />
          </Pressable>
        ) : null}
      </View>

      {permission && !permission.granted ? (
        permission.canAskAgain ? (
          <Button
            title={t('scan.allowCamera')}
            onPress={() => void requestPermission()}
            testID="btn-allow-camera"
          />
        ) : Platform.OS !== 'web' ? (
          <Button
            title={t('scan.openSettings')}
            variant="secondary"
            onPress={() => void Linking.openSettings()}
          />
        ) : null
      ) : null}

      <Button
        title={t('scan.manualEntry')}
        variant="secondary"
        icon="keypad-outline"
        onPress={() => {
          setManualCode('');
          setManualOpen(true);
        }}
        testID="btn-manual"
      />

      {state.status === 'loading' ? (
        <View style={styles.status} accessibilityLiveRegion="polite" testID="scan-loading">
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText>{t('scan.searching')}</AppText>
        </View>
      ) : null}

      {state.status === 'invalid' ? (
        <Banner
          tone="error"
          message={
            state.reason === 'checksum' ? t('scan.invalidChecksum') : t('scan.invalidFormat')
          }
          testID="scan-invalid"
        />
      ) : null}

      {state.status === 'error' ? (
        <Banner tone="error" message={state.message} testID="scan-error">
          <Button title={t('scan.scanAgain')} variant="secondary" onPress={scanAgain} />
        </Banner>
      ) : null}

      {state.status === 'not_found' ? (
        <Banner tone="info" message={t('scan.notFound')} testID="scan-not-found">
          <AppText muted>{t('scan.code', { code: state.barcode })}</AppText>
          <Button
            title={t('scan.registerProduct')}
            onPress={() => navigation.navigate('RegisterProduct', { barcode: state.barcode })}
            testID="btn-register-product"
          />
          <Button title={t('scan.scanAgain')} variant="secondary" onPress={scanAgain} />
        </Banner>
      ) : null}

      {state.status === 'found' ? (
        <>
          <ProductResultCard
            product={state.result.product}
            verdict={state.result.evaluation.globalVerdict}
            onPress={() =>
              navigation.navigate('ProductDetail', { barcode: state.result.product.barcode })
            }
            testID="scan-result"
          />
          <SpeakButton
            getText={() =>
              verdictSpeech(state.result.product, state.result.evaluation, catalog.conditions)
            }
          />
          <Button
            title={t('scan.scanAgain')}
            variant="secondary"
            icon="scan-outline"
            onPress={scanAgain}
            testID="btn-scan-again"
          />
        </>
      ) : null}

      <AppDialog
        visible={manualOpen}
        title={t('scan.manualTitle')}
        message={t('scan.manualText')}
        onRequestClose={() => setManualOpen(false)}
        testID="dialog-manual"
        actions={
          <>
            <Button title={t('scan.search')} onPress={submitManual} testID="btn-manual-search" />
            <Button
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => setManualOpen(false)}
            />
          </>
        }
      >
        <TextField
          label={t('scan.manualLabel')}
          value={manualCode}
          onChangeText={(v) => setManualCode(v.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
          maxLength={14}
          autoFocus
          onSubmitEditing={submitManual}
          testID="input-barcode"
        />
      </AppDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewfinder: {
    height: 260,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraMessage: { padding: spacing.lg, alignItems: 'center', gap: spacing.sm },
  cameraText: { color: colors.onButton },
  frame: {
    position: 'absolute',
    width: '80%',
    height: 130,
    borderWidth: 4,
    borderColor: colors.onButton,
    borderRadius: radius.md,
  },
  torch: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    width: minTouchSize + 8,
    height: minTouchSize + 8,
    borderRadius: (minTouchSize + 8) / 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { alignItems: 'center', gap: spacing.sm, padding: spacing.md },
});
