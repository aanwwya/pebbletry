import { API_URL } from "@/config";
import { copy } from "@/copy";
import {
  Account,
  AuthResponse,
  Card,
  DeckDetail,
  DeckSummary,
  FlagReason,
  History,
  MaterialSubmission,
  PomodoroPayload,
  PomodoroSession,
  Rating,
  RevisionSession
} from "@/types";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

type ErrorCopyKey = keyof typeof copy.errors;

export function messageForError(error: unknown, fallback?: string): string {
  if (error instanceof ApiError) {
    const mapped = (copy.errors as Record<string, string>)[error.code];
    if (mapped) {
      return mapped;
    }
    if (error.code === "network") {
      return copy.errors.network;
    }
    return fallback ?? copy.errors.unknown;
  }
  return fallback ?? copy.errors.unknown;
}

export function errorCode(error: unknown): string {
  return error instanceof ApiError ? error.code : "unknown";
}

let getTokenHandler: (() => Promise<string | null>) | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiAuthHandlers(handlers: {
  getToken: () => Promise<string | null>;
  onUnauthorized: () => void;
}): void {
  getTokenHandler = handlers.getToken;
  unauthorizedHandler = handlers.onUnauthorized;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  skipAuthHandler?: boolean;
  isFormData?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getTokenHandler ? await getTokenHandler() : null;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers ?? {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.isFormData) {
      body = options.body as FormData;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 45_000);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: controller.signal
    });
  } catch {
    clearTimeout(timeout);
    throw new ApiError("network", copy.errors.network, 0);
  }
  clearTimeout(timeout);

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const record = (payload ?? {}) as Record<string, unknown>;
    const nested = (record.error ?? {}) as Record<string, unknown>;
    const code = typeof nested.code === "string" ? nested.code : undefined;
    const message = typeof nested.message === "string" ? nested.message : undefined;
    if (response.status === 401 && !options.skipAuthHandler && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const fallbackCode =
      response.status === 422
        ? "invalid_request"
        : response.status === 401
          ? "unauthorized"
          : "unknown";
    throw new ApiError(code ?? fallbackCode, message ?? copy.errors.unknown, response.status);
  }

  return payload as T;
}

function errorCopyKey(key: ErrorCopyKey): string {
  return copy.errors[key];
}

export const api = {
  signUp(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>("/v1/auth/sign-up", {
      method: "POST",
      body: { email, password },
      skipAuthHandler: true
    });
  },

  signIn(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>("/v1/auth/sign-in", {
      method: "POST",
      body: { email, password },
      skipAuthHandler: true
    });
  },

  getMe(): Promise<Account> {
    return request<Account>("/v1/me");
  },

  updateTimezone(timezone: string): Promise<Account> {
    return request<Account>("/v1/me", { method: "PATCH", body: { timezone } });
  },

  giveConsent(payload: {
    age_18_plus: boolean;
    third_party_processing: boolean;
    data_storage: boolean;
  }): Promise<Account> {
    return request<Account>("/v1/consents", { method: "POST", body: payload });
  },

  deleteAccount(): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>("/v1/account", { method: "DELETE" });
  },

  createMaterial(input: MaterialSubmission): Promise<DeckDetail> {
    const form = new FormData();
    if (input.pastedText && input.pastedText.trim()) {
      form.append("pasted_text", input.pastedText);
    }
    if (input.title && input.title.trim()) {
      form.append("title", input.title.trim());
    }
    if (input.file) {
      form.append(
        "file",
        {
          uri: input.file.uri,
          name: input.file.name,
          type: input.file.type || "application/pdf"
        } as unknown as Blob
      );
    }
    return request<DeckDetail>("/v1/material-requests", {
      method: "POST",
      body: form,
      isFormData: true,
      timeoutMs: 120_000,
      headers: { "Idempotency-Key": `material_${Date.now().toString(36)}` }
    });
  },

  listDecks(): Promise<DeckSummary[]> {
    return request<DeckSummary[]>("/v1/decks");
  },

  getDeck(deckId: string): Promise<DeckDetail> {
    return request<DeckDetail>(`/v1/decks/${deckId}`);
  },

  deleteDeck(deckId: string): Promise<void> {
    return request<void>(`/v1/decks/${deckId}`, { method: "DELETE" });
  },

  createRevisionSession(deckId: string): Promise<RevisionSession> {
    return request<RevisionSession>(`/v1/decks/${deckId}/revision-sessions`, {
      method: "POST"
    });
  },

  getRevisionSession(sessionId: string): Promise<RevisionSession> {
    return request<RevisionSession>(`/v1/revision-sessions/${sessionId}`);
  },

  rateCard(
    sessionId: string,
    cardId: string,
    rating: Rating,
    clientEventId: string
  ): Promise<RevisionSession> {
    return request<RevisionSession>(`/v1/revision-sessions/${sessionId}/ratings`, {
      method: "POST",
      body: { card_id: cardId, rating, client_event_id: clientEventId }
    });
  },

  flagCard(cardId: string, reason: FlagReason): Promise<{ flagged: boolean }> {
    return request<{ flagged: boolean }>(`/v1/cards/${cardId}/flags`, {
      method: "POST",
      body: { reason }
    });
  },

  getHistory(limit = 200): Promise<History> {
    return request<History>(`/v1/history?limit=${limit}`);
  },

  savePomodoro(payload: PomodoroPayload): Promise<PomodoroSession> {
    return request<PomodoroSession>("/v1/pomodoro-sessions", {
      method: "POST",
      body: payload
    });
  }
};

export function describeError(error: unknown, fallback?: string): string {
  return messageForError(error, fallback);
}

export function unsupportedError(code: string): ApiError {
  return new ApiError(code, errorCopyKey("unknown"), 0);
}

export type { Card };
