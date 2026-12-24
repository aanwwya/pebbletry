import React from "react";
import { Redirect, Stack } from "expo-router";

import { useAuth } from "@/auth";
import { LoadingScreen } from "@/components/LoadingScreen";

export default function AuthLayout() {
  const { status, account } = useAuth();
  if (status === "loading") {
    return <LoadingScreen />;
  }
  if (status === "authenticated") {
    return <Redirect href={account?.consent ? "/" : "/consent"} />;
  }
  return <Stack screenOptions={{ headerShown: false, animation: "fade" }} />;
}
