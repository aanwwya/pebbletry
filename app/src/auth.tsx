import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import * as SecureStore from "expo-secure-store";

import { authMode } from "@/config";
import { api, ApiError, setApiAuthHandlers } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Account } from "@/types";

const TOKEN_KEY = "pebble.local.token";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface SignUpResult {
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  status: AuthStatus;
  account: Account | null;
  authMode: "local" | "supabase";
  signUp: (email: string, password: string) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  giveConsent: (payload: {
    age_18_plus: boolean;
    third_party_processing: boolean;
    data_storage: boolean;
  }) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseError(error: { message?: string; status?: number } | null): ApiError {
  const message = error?.message ?? "Something went wrong. Please try again.";
  const lower = message.toLowerCase();
  const status = error?.status ?? 400;
  if (lower.includes("invalid login credentials")) {
    return new ApiError("invalid_credentials", message, status);
  }
  if (lower.includes("already registered") || lower.includes("already been registered")) {
    return new ApiError("email_taken", message, status);
  }
  if (lower.includes("password")) {
    return new ApiError("weak_password", message, status);
  }
  if (lower.includes("email")) {
    return new ApiError("invalid_email", message, status);
  }
  return new ApiError("unknown", message, status);
}

async function persistLocalToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    // The session still lives in memory for this launch if secure storage is unavailable.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const clearLocalSession = useCallback(async () => {
    tokenRef.current = null;
    await persistLocalToken(null);
    if (mountedRef.current) {
      setAccount(null);
    }
  }, []);

  const handleUnauthorized = useCallback(() => {
    if (authMode === "local") {
      void clearLocalSession();
      return;
    }
    if (mountedRef.current) {
      setAccount(null);
    }
    if (supabase) {
      void supabase.auth.signOut().catch(() => undefined);
    }
  }, [clearLocalSession]);

  const getToken = useCallback(async (): Promise<string | null> => {
    if (authMode === "local") {
      return tokenRef.current;
    }
    if (!supabase) {
      return null;
    }
    try {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    setApiAuthHandlers({ getToken, onUnauthorized: handleUnauthorized });
  }, [getToken, handleUnauthorized]);

  const applyTimezone = useCallback(async (accountToSync: Account) => {
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (timezone && timezone !== accountToSync.timezone) {
        const updated = await api.updateTimezone(timezone);
        if (mountedRef.current) {
          setAccount(updated);
        }
      }
    } catch {
      // Timezone keeps the default "UTC" until a later sign-in can sync it.
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;

    if (authMode === "local") {
      (async () => {
        try {
          let stored: string | null = null;
          try {
            stored = await SecureStore.getItemAsync(TOKEN_KEY);
          } catch {
            stored = null;
          }
          if (!stored) {
            return;
          }
          tokenRef.current = stored;
          const me = await api.getMe();
          if (active) {
            setAccount(me);
            void applyTimezone(me);
          }
        } catch {
          tokenRef.current = null;
          await persistLocalToken(null);
          if (active) {
            setAccount(null);
          }
        } finally {
          if (active) {
            setBootstrapped(true);
          }
        }
      })();
      return () => {
        active = false;
        mountedRef.current = false;
      };
    }

    if (!supabase) {
      const immediate = setTimeout(() => {
        if (active) {
          setBootstrapped(true);
        }
      }, 0);
      return () => {
        active = false;
        mountedRef.current = false;
        clearTimeout(immediate);
      };
    }

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          return;
        }
        const me = await api.getMe();
        if (active) {
          setAccount(me);
          void applyTimezone(me);
        }
      } catch {
        if (active) {
          setAccount(null);
        }
      } finally {
        if (active) {
          setBootstrapped(true);
        }
      }
    })();

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && active) {
        setAccount(null);
      }
    });

    return () => {
      active = false;
      mountedRef.current = false;
      subscription.subscription.unsubscribe();
    };
  }, [applyTimezone]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (authMode === "local") {
        const result = await api.signIn(normalized, password);
        tokenRef.current = result.token;
        await persistLocalToken(result.token);
        if (mountedRef.current) {
          setAccount(result.account);
        }
        await applyTimezone(result.account);
        return;
      }
      if (!supabase) {
        throw new ApiError("unknown", "Authentication is not configured.", 0);
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalized,
        password
      });
      if (error || !data.session) {
        throw mapSupabaseError(error);
      }
      const me = await api.getMe();
      if (mountedRef.current) {
        setAccount(me);
      }
      await applyTimezone(me);
    },
    [applyTimezone]
  );

  const signUp = useCallback(
    async (email: string, password: string): Promise<SignUpResult> => {
      const normalized = email.trim().toLowerCase();
      if (authMode === "local") {
        const result = await api.signUp(normalized, password);
        tokenRef.current = result.token;
        await persistLocalToken(result.token);
        if (mountedRef.current) {
          setAccount(result.account);
        }
        await applyTimezone(result.account);
        return { needsEmailConfirmation: false };
      }
      if (!supabase) {
        throw new ApiError("unknown", "Authentication is not configured.", 0);
      }
      const { data, error } = await supabase.auth.signUp({ email: normalized, password });
      if (error) {
        throw mapSupabaseError(error);
      }
      if (!data.session) {
        return { needsEmailConfirmation: true };
      }
      const me = await api.getMe();
      if (mountedRef.current) {
        setAccount(me);
      }
      await applyTimezone(me);
      return { needsEmailConfirmation: false };
    },
    [applyTimezone]
  );

  const signOut = useCallback(async () => {
    if (authMode === "local") {
      await clearLocalSession();
      return;
    }
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Local state is cleared below regardless.
      }
    }
    if (mountedRef.current) {
      setAccount(null);
    }
  }, [clearLocalSession]);

  const refreshAccount = useCallback(async () => {
    const me = await api.getMe();
    if (mountedRef.current) {
      setAccount(me);
    }
  }, []);

  const giveConsent = useCallback(
    async (payload: {
      age_18_plus: boolean;
      third_party_processing: boolean;
      data_storage: boolean;
    }) => {
      const updated = await api.giveConsent(payload);
      if (mountedRef.current) {
        setAccount(updated);
      }
    },
    []
  );

  const deleteAccount = useCallback(async () => {
    await api.deleteAccount();
    if (authMode === "local") {
      tokenRef.current = null;
      await persistLocalToken(null);
    } else if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // The Account is already deleted on the server.
      }
    }
    if (mountedRef.current) {
      setAccount(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !bootstrapped ? "loading" : account ? "authenticated" : "unauthenticated",
      account,
      authMode,
      signUp,
      signIn,
      signOut,
      refreshAccount,
      giveConsent,
      deleteAccount
    }),
    [
      bootstrapped,
      account,
      signUp,
      signIn,
      signOut,
      refreshAccount,
      giveConsent,
      deleteAccount
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
