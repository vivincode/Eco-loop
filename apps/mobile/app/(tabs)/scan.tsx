import React, { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused, useRouter } from "expo-router";
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import {
  Barcode,
  Camera,
  History,
  Image as ImageIcon,
  Maximize2,
  Zap,
} from "lucide-react-native";
import {
  Button,
  Card,
  EmptyView,
  ScreenContainer,
} from "@/components/ui";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function ScanTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [barcodeMode, setBarcodeMode] = useState(false);
  const [torch, setTorch] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const lastScannedRef = useRef<string | null>(null);

  const handleCapturePhoto = async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setScanError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.78,
      });
      if (photo?.uri) {
        router.push({
          pathname: "/scanner/preview",
          params: {
            uri: photo.uri,
            mimeType: photo.format === "png" ? "image/png" : "image/jpeg",
          },
        });
      }
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Unable to capture photo."
      );
    } finally {
      setCapturing(false);
    }
  };

  const handlePickGallery = async () => {
    setScanError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setScanError("Photo library permission is needed to pick an item photo.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      allowsMultipleSelection: false,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      const asset = result.assets[0];
      router.push({
        pathname: "/scanner/preview",
        params: {
          uri: asset.uri,
          mimeType: asset.mimeType ?? "image/jpeg",
        },
      });
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (!barcodeMode || !result.data) return;
    if (lastScannedRef.current === result.data) return;
    lastScannedRef.current = result.data;
    setBarcodeMode(false);
    router.push({
      pathname: "/scanner/preview",
      params: {
        barcode: result.data,
      },
    });
    setTimeout(() => {
      lastScannedRef.current = null;
    }, 2000);
  };

  return (
    <ScreenContainer
      edges={[]}
      scrollable={false}
      contentContainerStyle={styles.container}
    >
      <View style={styles.topRow}>
        <View style={styles.modeToggle}>
          <Pressable
            onPress={() => setBarcodeMode(false)}
            style={[styles.modeBtn, !barcodeMode && styles.modeBtnActive]}
          >
            <Camera
              size={16}
              color={!barcodeMode ? colors.surface : colors.charcoal}
            />
            <Text
              style={[
                styles.modeBtnText,
                !barcodeMode && styles.modeBtnTextActive,
              ]}
            >
              Photo AI
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setBarcodeMode(true)}
            style={[styles.modeBtn, barcodeMode && styles.modeBtnActive]}
          >
            <Barcode
              size={16}
              color={barcodeMode ? colors.surface : colors.charcoal}
            />
            <Text
              style={[
                styles.modeBtnText,
                barcodeMode && styles.modeBtnTextActive,
              ]}
            >
              Barcode
            </Text>
          </Pressable>
        </View>

        <View style={styles.utilityBtns}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open fullscreen scanner"
            onPress={() => router.push("/scanner/camera")}
            style={styles.iconPill}
          >
            <Maximize2 size={18} color={colors.forest} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan history"
            onPress={() => router.push("/scanner/history")}
            style={styles.iconPill}
          >
            <History size={18} color={colors.forest} />
          </Pressable>
        </View>
      </View>

      {scanError ? (
        <Card variant="muted" style={styles.errCard}>
          <Text style={styles.errText}>{scanError}</Text>
        </Card>
      ) : null}

      <View style={styles.cameraStage}>
        {!permission ? (
          <EmptyView
            title="Checking camera permission"
            description="Preparing your device camera for waste classification."
          />
        ) : !permission.granted ? (
          <View style={styles.permissionBox}>
            <EmptyView
              title="Camera access is required"
              description={
                permission.canAskAgain
                  ? "Grant camera permission to photograph items or scan product barcodes, or choose a photo from your gallery."
                  : "Camera permission was denied. Enable Camera access in Android Settings or select a photo from your gallery."
              }
              icon={<Camera size={24} color={colors.forest} />}
              actionLabel={
                permission.canAskAgain ? "Enable Camera" : "Open App Settings"
              }
              onAction={() => {
                if (permission.canAskAgain) {
                  void requestPermission();
                } else {
                  void Linking.openSettings();
                }
              }}
            />
            <Button
              title="Pick Photo from Gallery"
              variant="outline"
              fullWidth
              leftIcon={<ImageIcon size={18} color={colors.forest} />}
              onPress={() => void handlePickGallery()}
            />
          </View>
        ) : isFocused ? (
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing="back"
            enableTorch={torch}
            onCameraReady={() => setCameraReady(true)}
            onMountError={(e) => setScanError(e.message)}
            barcodeScannerSettings={
              barcodeMode
                ? {
                    barcodeTypes: [
                      "ean13",
                      "ean8",
                      "upc_a",
                      "upc_e",
                      "qr",
                      "code128",
                    ],
                  }
                : undefined
            }
            onBarcodeScanned={barcodeMode ? handleBarcodeScanned : undefined}
          >
            <View style={styles.cameraOverlay}>
              <View style={styles.reticle}>
                <Text style={styles.reticleHint}>
                  {barcodeMode
                    ? "Align product barcode inside frame"
                    : "Center item on a plain background"}
                </Text>
              </View>
              <Pressable
                onPress={() => setTorch((t) => !t)}
                style={[styles.torchBtn, torch && styles.torchBtnActive]}
              >
                <Zap size={18} color={colors.surface} />
              </Pressable>
            </View>
          </CameraView>
        ) : (
          <View style={styles.pausedPlaceholder}>
            <Text style={styles.pausedText}>Camera paused</Text>
          </View>
        )}
      </View>

      <View style={styles.controlsRow}>
        <Button
          title="Gallery"
          variant="outline"
          leftIcon={<ImageIcon size={18} color={colors.forest} />}
          onPress={() => void handlePickGallery()}
          style={styles.sideBtn}
        />
        <Button
          title={barcodeMode ? "Scanning..." : "Capture Photo"}
          variant="primary"
          size="lg"
          loading={capturing}
          disabled={!permission?.granted || barcodeMode || !cameraReady}
          onPress={() => void handleCapturePhoto()}
          style={styles.captureBtn}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  modeBtnActive: {
    backgroundColor: colors.forest,
  },
  modeBtnText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
  },
  modeBtnTextActive: {
    color: colors.surface,
  },
  utilityBtns: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  iconPill: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  errCard: {
    padding: spacing.sm,
    backgroundColor: colors.dangerBg,
  },
  errText: {
    ...typography.caption,
    color: colors.danger,
  },
  cameraStage: {
    flex: 1,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.charcoal,
    justifyContent: "center",
  },
  permissionBox: {
    padding: spacing.lg,
    backgroundColor: colors.canvas,
    flex: 1,
    justifyContent: "center",
    gap: spacing.md,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  reticle: {
    width: "84%",
    height: "54%",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
    borderRadius: radius.lg,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: spacing.md,
  },
  reticleHint: {
    ...typography.caption,
    color: colors.surface,
    backgroundColor: "rgba(28,36,32,0.7)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  torchBtn: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: "rgba(28,36,32,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  torchBtnActive: {
    backgroundColor: colors.amber,
  },
  pausedPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pausedText: {
    ...typography.body,
    color: colors.surface,
  },
  controlsRow: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
  },
  sideBtn: {
    minWidth: 112,
  },
  captureBtn: {
    flex: 1,
  },
});
