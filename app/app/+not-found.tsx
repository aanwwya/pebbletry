import React from "react";
import { router } from "expo-router";

import { copy } from "@/copy";
import { Button, EmptyState, Screen } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <Screen scroll={false} contentStyle={{ justifyContent: "center" }}>
      <EmptyState
        icon="compass-outline"
        title="This path has no pebble."
        body="The page you were looking for could not be found."
        actionLabel={copy.tabs.home}
        onAction={() => router.replace("/")}
      />
      <Button
        label={copy.common.back}
        variant="ghost"
        onPress={() => router.replace("/")}
        style={{ marginTop: 12 }}
      />
    </Screen>
  );
}
