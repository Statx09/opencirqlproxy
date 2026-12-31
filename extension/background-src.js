
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://pjllwvqutytxtskzxwka.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBqbGx3dnF1dHl0eHRza3p4d2thIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI3Njg0OTQsImV4cCI6MjA3ODM0NDQ5NH0.dm3QVNBmL9wnn0dabrTe-dqQQTqDUrsLXUzZ19ij-eE";

const extensionStorage = {
  async getItem(key) {
    const result = await chrome.storage.local.get(key);
    return result[key] ?? null;
  },
  async setItem(key, value) {
    await chrome.storage.local.set({ [key]: value });
  },
  async removeItem(key) {
    await chrome.storage.local.remove(key);
  }
};

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: extensionStorage,
    storageKey: "cirql-extension-auth",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: "pkce"
  }
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CIRQL_EXTENSION_LOGIN") return;

  (async () => {
    try {
      const redirectTo = chrome.identity.getRedirectURL();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true
        }
      });

      if (error) throw error;
      if (!data?.url) throw new Error("Google sign-in URL was not returned.");

      const callbackUrl = await chrome.identity.launchWebAuthFlow({
        url: data.url,
        interactive: true
      });

      const callback = new URL(callbackUrl);
      const code = callback.searchParams.get("code");

      if (!code) {
        throw new Error(
          callback.searchParams.get("error_description") ||
          callback.searchParams.get("error") ||
          "Google sign-in did not return an authorization code."
        );
      }

      const { data: sessionData, error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(code);

      if (exchangeError) throw exchangeError;
      if (!sessionData.session) throw new Error("No session was returned.");

      sendResponse({
        success: true,
        session: sessionData.session
      });
    } catch (error) {
      sendResponse({
        success: false,
        error: error.message || "Extension sign-in failed."
      });
    }
  })();

  return true;
});

