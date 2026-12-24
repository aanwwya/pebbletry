import React from "react";
import { Redirect, Stack } from "expo-router";

import { useAuth } from "@/auth";
import { LoadingScreen } from "@/components/LoadingScreen";

export default function OnboardingLayout() {
  const { status, account } = useAuth();
  if (status === "loading") {
    return <LoadingScreen />;
  }
  if (status === "unauthenticated") {
    return <Redirect href="/welcome" />;
  }
  if (account?.consent) {
    return <Redirect href="/" />;
  }
  return <Stack screenOptions={{ headerShown: false, animation: "fade" }} />;
}
