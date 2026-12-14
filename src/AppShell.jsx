import React, { useEffect, useState } from "react";
import LandingPage from "./LandingPage";
import HostCard from "./components/HostCard";
import { useUser } from "./hooks/useUser";
import { supabase } from "./lib/supabaseClient";
import { normalizeHost } from "./utils/normalizeHost";
import NovaTestScreen from "./components/NovaTestScreen";

export default function AppShell() {
  const { user, login, logout } = useUser();

  const [sharedProfile, setSharedProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  const publicPath = typeof window !== "undefined" ? window.location.pathname : "";
  const hostSlug = publicPath.match(/^\/host\/([a-z0-9-]+)\/?$/i)?.[1]?.toLowerCase() || null;
  const memberSlug = publicPath.match(/^\/u\/([a-z0-9-]+)\/?$/i)?.[1]?.toLowerCase() || null;
  const profileId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("profile")
      : null;
  const publicColumn = hostSlug ? "public_slug" : memberSlug ? "profile_slug" : null;
  const publicSlug = hostSlug || memberSlug;
  const hasSharedProfileRoute = Boolean(profileId || publicSlug);

  useEffect(() => {
    if (!hasSharedProfileRoute) {
      setSharedProfile(null);
      setProfileError("");
      return;
    }

    let cancelled = false;

    async function loadSharedProfile() {
      setProfileLoading(true);
      setProfileError("");
      setSharedProfile(null);

      let profileQuery = supabase.from("profiles").select("*");
      profileQuery = profileId
        ? profileQuery.eq("id", profileId)
        : profileQuery.eq(publicColumn, publicSlug);
      const { data, error } = await profileQuery.maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        console.error("PUBLIC PROFILE LOAD ERROR:", error);
        setProfileError("This profile could not be found.");
        setProfileLoading(false);
        return;
      }

      if (!profileId && ((publicColumn === "public_slug" && data.user_id && data.is_ai !== true) || (publicColumn === "profile_slug" && (data.is_ai === true || !data.user_id)))) {
        setProfileError("This profile could not be found.");
        setProfileLoading(false);
        return;
      }
      setSharedProfile(normalizeHost(data));
      setProfileLoading(false);
    }

    loadSharedProfile();

    return () => {
      cancelled = true;
    };
  }, [profileId, publicColumn, publicSlug, hasSharedProfileRoute]);

  if (user === undefined) {
    return <div>Loading...</div>;
  }

if (new URLSearchParams(window.location.search).get("nova-test") === "1") {
  return <NovaTestScreen user={user} />;
}

  if (hasSharedProfileRoute) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#000",
          color: "#fff",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 12,
          boxSizing: "border-box",
        }}
      >
        {profileLoading && <p>Loading profile...</p>}

        {profileError && (
          <div style={{ textAlign: "center" }}>
            <p>{profileError}</p>
            <button onClick={() => window.location.assign("/")}>
              Explore Cirql
            </button>
          </div>
        )}

        {sharedProfile && (
          <div
            style={{
              width: "100%",
              maxWidth: 520,
              height: "min(850px, 95vh)",
              position: "relative",
            }}
          >
            <HostCard
              host={sharedProfile}
              variant="expanded"
              onClose={() => window.location.assign("/")}
              onAction={() => {
                if (user) {
                  window.location.assign("/");
                } else {
                  login();
                }
              }}
            />

            <div
              style={{
                position: "absolute",
                bottom: 12,
                left: 12,
                right: 12,
                zIndex: 5,
                textAlign: "center",
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  padding: "8px 14px",
                  borderRadius: 20,
                  background: "rgba(0,0,0,0.7)",
                  color: "#fff",
                  fontSize: 12,
                }}
              >
                Discover more people on Cirql
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <LandingPage
      user={user}
      onLogin={login}
      onLogout={logout}
    />
  );
}