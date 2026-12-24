import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

import { copy } from "@/copy";

export const POMODORO_CHANNEL_ID = "pomodoro";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false
  })
});

export async function configureNotifications(): Promise<void> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(POMODORO_CHANNEL_ID, {
        name: "Pomodoro",
        importance: AndroidImportance.DEFAULT,
        sound: null
      });
    }
  } catch {
    // Local notifications are a quiet enhancement; the timer works without them.
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function schedulePhaseEndNotification(
  phase: "focus" | "break",
  secondsFromNow: number
): Promise<string | null> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) {
      return null;
    }
    const seconds = Math.max(1, Math.round(secondsFromNow));
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title:
          phase === "focus"
            ? copy.focus.notificationTitleFocus
            : copy.focus.notificationTitleBreak,
        body:
          phase === "focus"
            ? copy.focus.notificationBodyFocus
            : copy.focus.notificationBodyBreak,
        sound: false
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
        channelId: POMODORO_CHANNEL_ID
      }
    });
    return identifier;
  } catch {
    return null;
  }
}

export async function cancelScheduledNotification(identifier: string | null): Promise<void> {
  if (!identifier) {
    return;
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Nothing to cancel.
  }
}
