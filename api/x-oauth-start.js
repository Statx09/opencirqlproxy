
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";
const REDIRECT_URI =
  "https://joincirql.vercel.app/api/x-oauth-callback";

const SCOPES = [
  "tweet.read",
  "tweet.write",
  "users.read",
  "media.write",
  "offline.access",
];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
    const clientId = process.env.X_CLIENT_ID;

    if (
      !supabaseUrl ||
      !serviceRoleKey ||
      !anonKey ||
      !clientId
    ) {
      throw new Error("X authorization is not configured");
    }

    const authorization = req.headers.authorization || "";
    const accessToken = authorization.match(
      /^Bearer\s+(.+)$/i
    )?.[1];

    if (!accessToken) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(accessToken);

    if (authError || !user) {
      return res.status(401).json({
        error: "Invalid or expired session",
      });
    }

    if (user.id !== ADMIN_ID) {
      return res.status(403).json({
        error: "Administrator access required",
      });
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      }
    );

    const { data: admin, error: adminError } =
      await adminClient
        .from("app_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (adminError || !admin) {
      return res.status(403).json({
        error: "Administrator authorization failed",
      });
    }

    // Remove expired authorization attempts.
    await adminClient
      .from("x_oauth_states")
      .delete()
      .lt("expires_at", new Date().toISOString());

    const state = crypto.randomBytes(32).toString("base64url");
    const codeVerifier = crypto.randomBytes(64).toString(
      "base64url"
    );

    const codeChallenge = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");

    const expiresAt = new Date(
      Date.now() + 10 * 60 * 1000
    ).toISOString();

    const { error: stateError } = await adminClient
      .from("x_oauth_states")
      .insert({
        state,
        code_verifier: codeVerifier,
        expires_at: expiresAt,
      });

    if (stateError) {
      throw new Error("Could not create authorization session");
    }

    const authorizationUrl = new URL(
      "https://x.com/i/oauth2/authorize"
    );

    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("client_id", clientId);
    authorizationUrl.searchParams.set(
      "redirect_uri",
      REDIRECT_URI
    );
    authorizationUrl.searchParams.set(
      "scope",
      SCOPES.join(" ")
    );
    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set(
      "code_challenge",
      codeChallenge
    );
    authorizationUrl.searchParams.set(
      "code_challenge_method",
      "S256"
    );

    return res.status(200).json({
      authorizationUrl: authorizationUrl.toString(),
    });
  } catch (error) {
    console.error("X OAuth start error:", error.message);

    return res.status(500).json({
      error: "Could not start X authorization",
    });
  }
}
