import { HistoryEntry, History } from "@/types";

const DAY_MS = 86_400_000;

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function localDateKey(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${`${minutes}`.padStart(2, "0")}:${`${seconds}`.padStart(2, "0")}`;
}

export function formatMinutes(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)} sec`;
  }
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

export function formatSummaryTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes === 0) {
    return `${rest} sec`;
  }
  return `${minutes} min ${rest} sec`;
}

export function formatCompactTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes === 0) {
    return `${rest}s`;
  }
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
}

export function formatLongDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric"
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

export function formatDateTime(iso: string): string {
  return `${formatShortDate(iso)} · ${formatTime(iso)}`;
}

export function greetingFor(date: Date): "morning" | "afternoon" | "evening" {
  const hour = date.getHours();
  if (hour < 12) {
    return "morning";
  }
  if (hour < 18) {
    return "afternoon";
  }
  return "evening";
}

export function dayLabel(iso: string, now: Date = new Date()): string {
  const target = new Date(iso);
  const diff = Math.round((startOfLocalDay(now) - startOfLocalDay(target)) / DAY_MS);
  if (diff === 0) {
    return "Today";
  }
  if (diff === 1) {
    return "Yesterday";
  }
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

export function buildHistoryEntries(history: History): HistoryEntry[] {
  const revision: HistoryEntry[] = history.revision_events.map((item) => ({
    kind: "revision" as const,
    id: `revision-${item.id}`,
    at: item.occurred_at,
    item
  }));
  const pomodoro: HistoryEntry[] = history.pomodoro_sessions.map((item) => ({
    kind: "pomodoro" as const,
    id: `pomodoro-${item.id}`,
    at: item.completed_at,
    item
  }));
  return [...revision, ...pomodoro].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
  );
}

export interface HistorySection {
  key: string;
  label: string;
  entries: HistoryEntry[];
}

export function groupHistoryByDay(
  entries: HistoryEntry[],
  now: Date = new Date()
): HistorySection[] {
  const groups = new Map<string, HistoryEntry[]>();
  for (const entry of entries) {
    const key = localDateKey(entry.at);
    const list = groups.get(key);
    if (list) {
      list.push(entry);
    } else {
      groups.set(key, [entry]);
    }
  }
  return [...groups.entries()].map(([key, list]) => ({
    key,
    label: dayLabel(list[0].at, now),
    entries: list
  }));
}

export function lastSevenDaysStart(now: Date = new Date()): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - 6);
  return start;
}

export function countThisWeek(history: History, now: Date = new Date()): {
  ratings: number;
  pomodoros: number;
} {
  const start = lastSevenDaysStart(now).getTime();
  const ratings = history.revision_events.filter(
    (item) => new Date(item.occurred_at).getTime() >= start
  ).length;
  const pomodoros = history.pomodoro_sessions.filter(
    (item) => new Date(item.completed_at).getTime() >= start
  ).length;
  return { ratings, pomodoros };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return "";
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function initialsForEmail(email: string): string {
  const name = email.split("@")[0] ?? "";
  const cleaned = name.replace(/[^a-zA-Z0-9]/g, " ").trim();
  if (!cleaned) {
    return "P";
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}
