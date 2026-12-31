import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://pjllwvqutytxtskzxwka.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBqbGx3dnF1dHl0eHRza3p4d2thIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI3Njg0OTQsImV4cCI6MjA3ODM0NDQ5NH0.dm3QVNBmL9wnn0dabrTe-dqQQTqDUrsLXUzZ19ij-eE";

const extensionStorage = {
  async getItem(key) { const r = await chrome.storage.local.get(key); return r[key] ?? null; },
  async setItem(key, value) { await chrome.storage.local.set({ [key]: value }); },
  async removeItem(key) { await chrome.storage.local.remove(key); }
};

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storage: extensionStorage, storageKey: "cirql-extension-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: "pkce" } });

const iframe = document.querySelector("iframe");
let loginInProgress = false;

window.addEventListener("message", async (event) => {
  if (event.origin !== "https://joincirql.vercel.app") return;
  if (event.source !== iframe.contentWindow) return;
  if (event.data?.type === "CIRQL_EXTENSION_HELLO") { iframe.contentWindow.postMessage({ type: "CIRQL_EXTENSION_READY" }, "https://joincirql.vercel.app"); return; }
  if (event.data?.type !== "CIRQL_EXTENSION_LOGIN_REQUEST") return;
  if (loginInProgress) return;
  loginInProgress = true;
  try {
    const redirectTo = chrome.identity.getRedirectURL();
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo, skipBrowserRedirect: true } });
    if (error) throw error;
    if (!data?.url) throw new Error("Google sign-in URL was not returned.");
    const callbackUrl = await chrome.identity.launchWebAuthFlow({ url: data.url, interactive: true });
    const callback = new URL(callbackUrl);
    const code = callback.searchParams.get("code");
    if (!code) throw new Error(callback.searchParams.get("error_description") || callback.searchParams.get("error") || "No authorization code returned.");
    const { data: result, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    if (!result.session) throw new Error("No session was returned.");
    iframe.contentWindow.postMessage({ type: "CIRQL_EXTENSION_AUTH_RESULT", success: true, session: { access_token: result.session.access_token, refresh_token: result.session.refresh_token } }, "https://joincirql.vercel.app");
  } catch (error) {
    iframe.contentWindow.postMessage({ type: "CIRQL_EXTENSION_AUTH_RESULT", success: false, error: error.message || "Google sign-in failed." }, "https://joincirql.vercel.app");
  } finally {
    loginInProgress = false;
  }
});

