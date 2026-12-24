import AsyncStorage from "@react-native-async-storage/async-storage";

import { api, ApiError } from "@/lib/api";
import { PomodoroPayload } from "@/types";

const PENDING_KEY = "pebble.focus.pending";

let syncing = false;

function isPomodoroPayload(value: unknown): value is PomodoroPayload {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.client_session_id === "string" &&
    typeof record.started_at === "string" &&
    typeof record.completed_at === "string" &&
    typeof record.focus_seconds === "number" &&
    typeof record.break_seconds === "number"
  );
}

async function writePending(items: PomodoroPayload[]): Promise<void> {
  if (items.length === 0) {
    await AsyncStorage.removeItem(PENDING_KEY);
    return;
  }
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(items));
}

export async function getPendingPomodoros(): Promise<PomodoroPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isPomodoroPayload);
  } catch {
    return [];
  }
}

export async function enqueuePendingPomodoro(payload: PomodoroPayload): Promise<void> {
  const items = await getPendingPomodoros();
  if (items.some((item) => item.client_session_id === payload.client_session_id)) {
    return;
  }
  items.push(payload);
  await writePending(items);
}

export async function syncPendingPomodoros(): Promise<{ synced: number; remaining: number }> {
  if (syncing) {
    const current = await getPendingPomodoros();
    return { synced: 0, remaining: current.length };
  }
  syncing = true;
  const settled = new Set<string>();
  let synced = 0;
  try {
    const snapshot = await getPendingPomodoros();
    for (const payload of snapshot) {
      try {
        await api.savePomodoro(payload);
        synced += 1;
        settled.add(payload.client_session_id);
      } catch (caught) {
        const permanentFailure =
          caught instanceof ApiError &&
          caught.status >= 400 &&
          caught.status < 500 &&
          caught.code !== "unauthorized";
        if (permanentFailure) {
          settled.add(payload.client_session_id);
        }
      }
    }
    if (settled.size > 0) {
      const current = await getPendingPomodoros();
      await writePending(
        current.filter((item) => !settled.has(item.client_session_id))
      );
    }
    const left = await getPendingPomodoros();
    return { synced, remaining: left.length };
  } catch {
    const left = await getPendingPomodoros();
    return { synced, remaining: left.length };
  } finally {
    syncing = false;
  }
}
