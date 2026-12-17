import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import {
  Award,
  Bell,
  Compass,
  HandHeart,
  Home,
  ScanLine,
  User,
} from "lucide-react-native";
import { useNotifications } from "@/features/messaging/useMessaging";
import { colors, radius, spacing, typography } from "@/theme/tokens";

function HeaderActions() {
  const router = useRouter();
  const { unreadCount } = useNotifications();

  return (
    <View style={styles.headerActions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        onPress={() => router.push("/notifications")}
        style={styles.iconBtn}
      >
        <Bell size={20} color={colors.forest} />
        {unreadCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {unreadCount > 9 ? "9+" : unreadCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile"
        onPress={() => router.push("/(tabs)/profile")}
        style={styles.iconBtn}
      >
        <User size={20} color={colors.forest} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.canvas,
        },
        headerShadowVisible: false,
        headerTintColor: colors.charcoal,
        headerTitleStyle: {
          ...typography.h2,
          color: colors.forest,
        },
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.subtleText,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          ...typography.micro,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "EcoLoop",
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "AI Waste Scanner",
          tabBarLabel: "Scan",
          tabBarIcon: ({ color, size }) => (
            <ScanLine size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Explore Nearby",
          tabBarLabel: "Explore",
          tabBarIcon: ({ color, size }) => (
            <Compass size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: "In Need Board",
          tabBarLabel: "In Need",
          tabBarIcon: ({ color, size }) => (
            <HandHeart size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="karma"
        options={{
          title: "Eco-Karma",
          tabBarLabel: "Karma",
          tabBarIcon: ({ color, size }) => <Award size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
          headerShown: false,
          title: "Profile",
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginRight: spacing.lg,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: colors.surface,
    fontSize: 10,
    fontWeight: "700",
  },
});
