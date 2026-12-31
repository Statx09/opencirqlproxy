
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const EXTENSION_ORIGIN =
  "chrome-extension://kbkopcohijiapldgkmmmnpmhlffllbfg";

export function useUser() {
  const [user, setUser] = useState(undefined);
  const [isExtension, setIsExtension] = useState(false);
  const pendingLoginRef = useRef(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    const handleExtensionMessage = async (event) => {
      if (event.origin !== EXTENSION_ORIGIN) return;
      if (event.source !== window.parent) return;

      if (event.data?.type === "CIRQL_EXTENSION_READY") {
        setIsExtension(true);
        return;
      }

      if (event.data?.type !== "CIRQL_EXTENSION_AUTH_RESULT") return;

      const pending = pendingLoginRef.current;
      if (!pending) return;

      clearTimeout(pending.timeoutId);
      pendingLoginRef.current = null;

      if (!event.data.success) {
        pending.reject(
          new Error(event.data.error || "Google sign-in failed.")
        );
        return;
      }

      try {
        const { error } = await supabase.auth.setSession({
          access_token: event.data.session.access_token,
          refresh_token: event.data.session.refresh_token,
        });

        if (error) throw error;

        pending.resolve();
      } catch (error) {
        pending.reject(error);
      }
    };

    window.addEventListener("message", handleExtensionMessage);

    if (window.parent !== window) {
  window.parent.postMessage(
    { type: "CIRQL_EXTENSION_HELLO" },
    EXTENSION_ORIGIN
  );
}

    return () => {
      subscription.unsubscribe();
      window.removeEventListener("message", handleExtensionMessage);
    };
  }, []);

  const login = async (redirectTo) => {
    if (isExtension) {
      if (pendingLoginRef.current) {
        throw new Error("A sign-in request is already in progress.");
      }

      return new Promise((resolve, reject) => {
        const timeoutId = window.setTimeout(() => {
          pendingLoginRef.current = null;
          reject(new Error("Google sign-in timed out. Please try again."));
        }, 120000);

        pendingLoginRef.current = {
          resolve,
          reject,
          timeoutId,
        };

        window.parent.postMessage(
          { type: "CIRQL_EXTENSION_LOGIN_REQUEST" },
          EXTENSION_ORIGIN
        );
      });
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectTo || window.location.origin,
      },
    });

    if (error) throw error;
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  return {
    user,
    login,
    logout,
  };
}

