import React, { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import {
  ArrowLeft,
  Barcode,
  Camera,
  History,
  Image as ImageIcon,
  Zap,
} from "lucide-react-native";
import { Button, EmptyView, OfflineBanner } from "@/components/ui";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function FullscreenCameraScreen() {
  const router = useRouter();
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [barcodeMode, setBarcodeMode] = useState(false);
  const [torch, setTorch] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastScannedRef = useRef<string | null>(null);

  const handleCapture = async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setErrorMsg(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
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
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to capture image."
      );
    } finally {
      setCapturing(false);
    }
  };

  const handlePickGallery = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg("Media permission is needed to pick a gallery photo.");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      allowsMultipleSelection: false,
    });

    if (!res.canceled && res.assets[0]?.uri) {
      const asset = res.assets[0];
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
      params: { barcode: result.data },
    });
    setTimeout(() => {
      lastScannedRef.current = null;
    }, 2000);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <OfflineBanner />
      <View style={styles.headerBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.headerBtn}
        >
          <ArrowLeft size={20} color={colors.surface} />
        </Pressable>

        <View style={styles.modeSwitch}>
          <Pressable
            onPress={() => setBarcodeMode(false)}
            style={[styles.modeTab, !barcodeMode && styles.modeTabActive]}
          >
            <Camera size={15} color={colors.surface} />
            <Text style={styles.modeTabText}>Photo</Text>
          </Pressable>
          <Pressable
            onPress={() => setBarcodeMode(true)}
            style={[styles.modeTab, barcodeMode && styles.modeTabActive]}
          >
            <Barcode size={15} color={colors.surface} />
            <Text style={styles.modeTabText}>Barcode</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan history"
          onPress={() => router.push("/scanner/history")}
          style={styles.headerBtn}
        >
          <History size={20} color={colors.surface} />
        </Pressable>
      </View>

      {errorMsg ? (
        <View style={styles.errBar}>
          <Text style={styles.errBarText}>{errorMsg}</Text>
        </View>
      ) : null}

      <View style={styles.stage}>
        {!permission?.granted ? (
          <View style={styles.permWrap}>
            <EmptyView
              title="Camera permission needed"
              description={
                permission?.canAskAgain === false
                  ? "Camera access was denied. Enable it in Android Settings or select an image from your gallery."
                  : "Allow EcoLoop to use the camera to scan waste items and barcodes."
              }
              icon={<Camera size={24} color={colors.forest} />}
              actionLabel={
                permission?.canAskAgain === false
                  ? "Open Settings"
                  : "Grant Camera Access"
              }
              onAction={() => {
                if (permission?.canAskAgain === false) {
                  void Linking.openSettings();
                } else {
                  void requestPermission();
                }
              }}
            />
            <Button
              title="Choose from Gallery"
              variant="outline"
              onPress={() => void handlePickGallery()}
            />
          </View>
        ) : (
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing="back"
            enableTorch={torch}
            onCameraReady={() => setCameraReady(true)}
            onMountError={(e) => setErrorMsg(e.message)}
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
            <View style={styles.overlay}>
              <Pressable
                onPress={() => setTorch((t) => !t)}
                style={[styles.torchBtn, torch && styles.torchOn]}
              >
                <Zap size={18} color={colors.surface} />
              </Pressable>
              <View style={styles.frameBox} />
              <Text style={styles.hintText}>
                {barcodeMode
                  ? "Point at a product barcode"
                  : "Frame one item clearly for Cloud Vision AI"}
              </Text>
            </View>
          </CameraView>
        )}
      </View>

      <View style={styles.footer}>
        <Button
          title="Gallery"
          variant="outline"
          leftIcon={<ImageIcon size={18} color={colors.forest} />}
          onPress={() => void handlePickGallery()}
          style={styles.galleryBtn}
        />
        <Button
          title={barcodeMode ? "Scanning Barcode..." : "Capture Photo"}
          variant="primary"
          size="lg"
          loading={capturing}
          disabled={!permission?.granted || barcodeMode || !cameraReady}
          onPress={() => void handleCapture()}
          style={styles.captureBtn}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.charcoal,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: radius.full,
    padding: 3,
  },
  modeTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  modeTabActive: {
    backgroundColor: colors.forest,
  },
  modeTabText: {
    ...typography.caption,
    color: colors.surface,
    fontWeight: "600",
  },
  errBar: {
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  errBarText: {
    ...typography.caption,
    color: colors.danger,
  },
  stage: {
    flex: 1,
    overflow: "hidden",
  },
  permWrap: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  torchBtn: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  torchOn: {
    backgroundColor: colors.amber,
  },
  frameBox: {
    width: "85%",
    height: "52%",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.85)",
    borderRadius: radius.lg,
  },
  hintText: {
    ...typography.caption,
    color: colors.surface,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    marginTop: spacing.md,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
  },
  galleryBtn: {
    minWidth: 112,
  },
  captureBtn: {
    flex: 1,
  },
});
