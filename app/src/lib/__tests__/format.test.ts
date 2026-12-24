import {
  buildHistoryEntries,
  countThisWeek,
  formatClock,
  formatCompactTime,
  formatFileSize,
  formatSummaryTime,
  groupHistoryByDay,
  initialsForEmail,
  localDateKey
} from "@/lib/format";
import { History } from "@/types";

function localIso(year: number, month: number, day: number, hour: number, minute = 0): string {
  return new Date(year, month, day, hour, minute).toISOString();
}

describe("format helpers", () => {
  it("formats timer clocks", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-30)).toBe("00:00");
    expect(formatClock(1500)).toBe("25:00");
    expect(formatClock(61)).toBe("01:01");
    expect(formatClock(59.2)).toBe("01:00");
  });

  it("formats durations for summaries and history", () => {
    expect(formatCompactTime(0)).toBe("0s");
    expect(formatCompactTime(45)).toBe("45s");
    expect(formatCompactTime(1800)).toBe("30m");
    expect(formatCompactTime(1874)).toBe("31m 14s");
    expect(formatSummaryTime(42)).toBe("42 sec");
    expect(formatSummaryTime(1874)).toBe("31 min 14 sec");
  });

  it("formats file sizes", () => {
    expect(formatFileSize(undefined)).toBe("");
    expect(formatFileSize(0)).toBe("");
    expect(formatFileSize(500)).toBe("1 KB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });

  it("builds a single history list ordered newest first", () => {
    const history: History = {
      revision_events: [
        {
          id: "r1",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c1",
          question: "What is a cell?",
          rating: "known",
          occurred_at: localIso(2026, 4, 10, 9)
        }
      ],
      pomodoro_sessions: [
        {
          id: "p1",
          started_at: localIso(2026, 4, 11, 8),
          completed_at: localIso(2026, 4, 11, 8, 30),
          focus_seconds: 1500,
          break_seconds: 300
        }
      ]
    };
    const entries = buildHistoryEntries(history);
    expect(entries.map((entry) => entry.kind)).toEqual(["pomodoro", "revision"]);
    expect(entries[0].at).toBe(localIso(2026, 4, 11, 8, 30));
  });

  it("groups history by local day with friendly labels", () => {
    const now = new Date(2026, 4, 11, 12);
    const history: History = {
      revision_events: [
        {
          id: "r1",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c1",
          question: "Q1",
          rating: "again",
          occurred_at: localIso(2026, 4, 11, 9)
        },
        {
          id: "r2",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c2",
          question: "Q2",
          rating: "known",
          occurred_at: localIso(2026, 4, 10, 18)
        }
      ],
      pomodoro_sessions: [
        {
          id: "p1",
          started_at: localIso(2026, 4, 8, 8),
          completed_at: localIso(2026, 4, 8, 8, 30),
          focus_seconds: 1500,
          break_seconds: 300
        }
      ]
    };
    const sections = groupHistoryByDay(buildHistoryEntries(history), now);
    const earlierLabel = new Date(2026, 4, 8, 8, 30).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
    expect(sections.map((section) => section.label)).toEqual(["Today", "Yesterday", earlierLabel]);
    expect(sections[0].entries).toHaveLength(1);
    expect(sections[1].entries[0].kind).toBe("revision");
    expect(localDateKey(localIso(2026, 4, 11, 9))).toBe("2026-05-11");
  });

  it("counts ratings and Pomodoros from the last seven local days", () => {
    const now = new Date(2026, 4, 11, 12);
    const history: History = {
      revision_events: [
        {
          id: "r1",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c1",
          question: "Q1",
          rating: "known",
          occurred_at: localIso(2026, 4, 11, 9)
        },
        {
          id: "r2",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c2",
          question: "Q2",
          rating: "again",
          occurred_at: localIso(2026, 4, 5, 9)
        },
        {
          id: "r3",
          session_id: "s1",
          deck_id: "d1",
          deck_title: "Cells",
          card_id: "c3",
          question: "Q3",
          rating: "known",
          occurred_at: localIso(2026, 4, 4, 9)
        }
      ],
      pomodoro_sessions: [
        {
          id: "p1",
          started_at: localIso(2026, 4, 10, 8),
          completed_at: localIso(2026, 4, 10, 8, 30),
          focus_seconds: 1500,
          break_seconds: 300
        },
        {
          id: "p2",
          started_at: localIso(2026, 4, 1, 8),
          completed_at: localIso(2026, 4, 1, 8, 30),
          focus_seconds: 1500,
          break_seconds: 300
        }
      ]
    };
    const counts = countThisWeek(history, now);
    expect(counts.ratings).toBe(2);
    expect(counts.pomodoros).toBe(1);
  });

  it("derives initials from an email address", () => {
    expect(initialsForEmail("ada.lovelace@example.com")).toBe("AL");
    expect(initialsForEmail("grace@example.com")).toBe("GR");
    expect(initialsForEmail("@example.com")).toBe("P");
  });
});
