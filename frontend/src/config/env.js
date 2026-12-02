/**
 * What it does: Reads optional VPS API or Supabase settings from `frontend/.env` and flags which live backend is active.
 * Who uses it: Imported by `frontend/src/services/supabaseClient.js` and `diuTelemetryService.js`.
 * What it talks to: Reads Vite `import.meta.env` browser environment variables.
 */

const RAW_VPS_API_URL = (import.meta.env.VITE_VPS_API_URL || "").trim();
const VPS_API_URL =
  RAW_VPS_API_URL === "same-origin" && typeof window !== "undefined"
    ? window.location.origin
    : RAW_VPS_API_URL.replace(/\/+$/, "");

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export const IS_VPS_API_CONFIGURED = Boolean(
  VPS_API_URL.startsWith("http://") || VPS_API_URL.startsWith("https://")
);

export const IS_SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL.startsWith("https://") && SUPABASE_ANON_KEY.length > 20
);

export const ENV = {
  VPS_API_URL,
  IS_VPS_API_CONFIGURED,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  IS_SUPABASE_CONFIGURED,
};
