import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import {
  Bell,
  Camera,
  ChevronRight,
  History,
  Lock,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  User,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  ErrorView,
  Input,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import {
  fetchCurrentProfile,
  updateCurrentProfile,
  uploadProfileAvatar,
} from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function UserProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["profile", "current"],
    queryFn: fetchCurrentProfile,
    enabled: isSupabaseConfigured,
  });

  const [fullName, setFullName] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setFullName(p.full_name ?? "");
    setNeighborhood(p.neighborhood_label ?? "");

    if (p.avatar_path && isSupabaseConfigured) {
      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase.storage
          .from("avatars")
          .createSignedUrl(p.avatar_path, 3600)
          .then((res) => {
            if (res.data?.signedUrl) {
              setAvatarUrl(res.data.signedUrl);
            }
          });
      }
    }
  }, [profileQuery.data]);

  const handleSaveProfile = async () => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateCurrentProfile({
        fullName: fullName.trim(),
        neighborhoodLabel: neighborhood.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ["profile", "current"] });
      setFeedback("Profile updated.");
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePickAvatar = async () => {
    const profile = profileQuery.data;
    if (!profile) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg("Photo permission is required to upload a profile photo.");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.75,
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (picked.canceled || !picked.assets[0]?.uri) return;

    setUploadingAvatar(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const asset = picked.assets[0];
      const path = await uploadProfileAvatar(
        profile.id,
        asset.uri,
        asset.mimeType ?? "image/jpeg"
      );
      await updateCurrentProfile({ avatarPath: path });
      setAvatarUrl(asset.uri);
      await queryClient.invalidateQueries({ queryKey: ["profile", "current"] });
      setFeedback("Avatar uploaded.");
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const links = [
    { label: "My Listings", icon: Package, route: "/marketplace/my-listings" as const },
    { label: "My Claims & Pickups", icon: ShoppingBag, route: "/marketplace/my-claims" as const },
    { label: "Scan History", icon: History, route: "/scanner/history" as const },
    { label: "Messages", icon: MessageSquare, route: "/messaging" as const },
    { label: "Notifications", icon: Bell, route: "/notifications" as const },
    { label: "Settings", icon: Settings, route: "/profile/settings" as const },
    { label: "Privacy & Account Controls", icon: Lock, route: "/profile/privacy" as const },
  ];

  return (
    <ScreenContainer
      title="Profile"
      showBack
      keyboardAvoiding
      refreshing={profileQuery.isRefetching}
      onRefresh={() => void profileQuery.refetch()}
    >
      {!isSupabaseConfigured ? (
        <ServiceUnavailableCard
          serviceName="User Profile"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      ) : profileQuery.isLoading ? (
        <LoadingView message="Loading your profile..." />
      ) : profileQuery.error ? (
        <ErrorView
          message={getReadableErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <View style={styles.content}>
          <Card style={styles.headerCard}>
            <View style={styles.avatarRow}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <User size={28} color={colors.forest} />
                </View>
              )}
              <View style={styles.identityCol}>
                <Text style={styles.nameText}>
                  {profileQuery.data?.full_name || "EcoLoop Member"}
                </Text>
                <Text style={styles.emailText}>{profileQuery.data?.email}</Text>
                <View style={styles.badgeRow}>
                  <Badge
                    label={
                      profileQuery.data?.role_verified
                        ? `${profileQuery.data.account_type.replace("_", " ")} • Verified`
                        : `${profileQuery.data?.account_type.replace("_", " ") ?? "household"}`
                    }
                    variant={profileQuery.data?.role_verified ? "mint" : "neutral"}
                  />
                </View>
              </View>
            </View>
            <Button
              title={uploadingAvatar ? "Uploading..." : "Change Profile Photo"}
              size="sm"
              variant="outline"
              loading={uploadingAvatar}
              leftIcon={<Camera size={16} color={colors.forest} />}
              onPress={() => void handlePickAvatar()}
            />
          </Card>

          <Card style={styles.editCard}>
            <Text style={styles.sectionTitle}>Edit Profile</Text>
            <Input
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your name"
            />
            <Input
              label="Neighborhood / Public Area"
              value={neighborhood}
              onChangeText={setNeighborhood}
              placeholder="e.g., Indiranagar Sector 2"
              helperText="Shown publicly on listings and requests."
            />
            {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}
            {feedback ? <Text style={styles.okText}>{feedback}</Text> : null}
            <Button
              title="Save Changes"
              loading={saving}
              disabled={!fullName.trim()}
              onPress={() => void handleSaveProfile()}
            />
          </Card>

          <Card padded={false} style={styles.linksCard}>
            {links.map((item, idx) => {
              const IconComponent = item.icon;
              return (
                <View
                  key={item.route}
                  style={[
                    styles.linkRowWrap,
                    idx > 0 && styles.linkDivider,
                  ]}
                >
                  <Button
                    title={item.label}
                    variant="ghost"
                    fullWidth
                    leftIcon={<IconComponent size={18} color={colors.forest} />}
                    rightIcon={<ChevronRight size={18} color={colors.subtleText} />}
                    onPress={() => router.push(item.route)}
                    style={styles.linkBtn}
                    textStyle={styles.linkBtnText}
                  />
                </View>
              );
            })}
          </Card>

          <Card variant="muted" style={styles.creditsCard}>
            <Text style={styles.creditsText}>
              This app was crafted by Vivin M, Rohan Kumar, Sukesh, Varshana Shree, Suruthika
            </Text>
          </Card>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  headerCard: {
    gap: spacing.md,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
  },
  avatarPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: radius.full,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  identityCol: {
    flex: 1,
    gap: 3,
  },
  nameText: {
    ...typography.h2,
    color: colors.charcoal,
  },
  emailText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  badgeRow: {
    marginTop: 2,
  },
  editCard: {
    gap: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
    marginBottom: spacing.sm,
  },
  errText: {
    ...typography.caption,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  okText: {
    ...typography.caption,
    color: colors.greenBin,
    fontWeight: "600",
    marginBottom: spacing.sm,
  },
  linksCard: {
    overflow: "hidden",
  },
  linkRowWrap: {
    paddingHorizontal: spacing.xs,
  },
  linkDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  linkBtn: {
    justifyContent: "flex-start",
    paddingHorizontal: spacing.md,
  },
  linkBtnText: {
    flex: 1,
    textAlign: "left",
    color: colors.charcoal,
  },
  creditsCard: {
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  creditsText: {
    ...typography.caption,
    color: colors.mutedText,
    textAlign: "center",
  },
});
