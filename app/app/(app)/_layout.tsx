import React from "react";
import { StyleSheet, View } from "react-native";
import { Redirect, Stack } from "expo-router";

import { useAuth } from "@/auth";
import { LoadingScreen } from "@/components/LoadingScreen";
import { colors } from "@/theme";

export default function AppLayout() {
  const { status, account } = useAuth();
  if (status === "loading") {
    return <LoadingScreen />;
  }
  if (status === "unauthenticated" || !account) {
    return <Redirect href="/welcome" />;
  }
  if (!account.consent) {
    return <Redirect href="/consent" />;
  }
  return (
    <View style={styles.flex}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          animation: "slide_from_right"
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen name="new-deck" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="decks/[id]" />
        <Stack.Screen name="revision/[id]" options={{ animation: "fade" }} />
        <Stack.Screen name="history" />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.paper
  }
});
