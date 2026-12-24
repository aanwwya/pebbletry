import { Platform } from "react-native";

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }
  return "http://127.0.0.1:8000";
}

export const API_URL = resolveApiUrl();

const rawSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const rawSupabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const SUPABASE_URL = rawSupabaseUrl ? rawSupabaseUrl.trim() : "";
export const SUPABASE_ANON_KEY = rawSupabaseAnonKey ? rawSupabaseAnonKey.trim() : "";
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const authMode: "local" | "supabase" = supabaseConfigured ? "supabase" : "local";

const configuredConsentVersion = process.env.EXPO_PUBLIC_CONSENT_VERSION;
export const CONSENT_VERSION =
  configuredConsentVersion && configuredConsentVersion.trim()
    ? configuredConsentVersion.trim()
    : "public-beta-1";
