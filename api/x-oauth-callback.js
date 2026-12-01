
import { createClient } from "@supabase/supabase-js";

const REDIRECT_URI =
  "https://joincirql.vercel.app/api/x-oauth-callback";

const EXPECTED_X_USERNAME = "Cirlq_";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).send("Method not allowed");
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const clientId = process.env.X_CLIENT_ID;
  const clientSecret = process.env.X_CLIENT_SECRET;

  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    !clientId ||
    !clientSecret
  ) {
    return res.status(500).send("X authorization is not configured.");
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

  try {
    const code = req.query.code;
    const state = req.query.state;
    const oauthError = req.query.error;

    if (oauthError) {
      return res
        .status(400)
        .send("X authorization was cancelled or denied.");
    }

    if (
      typeof code !== "string" ||
      typeof state !== "string"
    ) {
      return res.status(400).send("Missing authorization details.");
    }

    const { data: stateRecord, error: stateError } =
      await adminClient
        .from("x_oauth_states")
        .select("code_verifier, expires_at")
        .eq("state", state)
        .maybeSingle();

    if (
      stateError ||
      !stateRecord ||
      new Date(stateRecord.expires_at).getTime() < Date.now()
    ) {
      return res
        .status(400)
        .send("Authorization session expired or invalid. Please try again.");
    }

    // Consume the one-time authorization state.
    const { error: deleteError } = await adminClient
      .from("x_oauth_states")
      .delete()
      .eq("state", state);

    if (deleteError) {
      throw new Error("Could not validate authorization session");
    }

    const basicCredentials = Buffer.from(
      `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`
    ).toString("base64");

    const tokenResponse = await fetch(
      "https://api.x.com/2/oauth2/token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicCredentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: stateRecord.code_verifier,
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("X token exchange failed:", tokenData);
      throw new Error("X could not complete account authorization");
    }

    const profileResponse = await fetch(
      "https://api.x.com/2/users/me?user.fields=username",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    const profileData = await profileResponse.json();
    const xUser = profileData.data;

    if (!profileResponse.ok || !xUser?.username) {
      throw new Error("Could not verify the authorized X account");
    }

    if (
      xUser.username.toLowerCase() !==
      EXPECTED_X_USERNAME.toLowerCase()
    ) {
      console.error(
        "Unexpected X account authorized:",
        xUser.username
      );

      return res
        .status(403)
        .send(
          `Wrong X account. You authorized @${xUser.username}. Please authorize @${EXPECTED_X_USERNAME}.`
        );
    }

    if (!tokenData.refresh_token) {
      throw new Error(
        "X did not provide a refresh token. Check offline.access permission."
      );
    }

    const expiresAt = new Date(
      Date.now() + Number(tokenData.expires_in) * 1000
    ).toISOString();

    const { error: saveError } = await adminClient
      .from("x_oauth_tokens")
      .upsert(
        {
          id: 1,
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token,
          expires_at: expiresAt,
          granted_scopes: tokenData.scope,
          x_user_id: xUser.id,
          x_username: xUser.username,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (saveError) {
      console.error("X token storage failed:", saveError.message);
      throw new Error("Could not securely save X authorization");
    }

    return res
      .status(200)
      .send(
        `<html><body style="font-family:Arial;padding:40px">
          <h2>CIRQL X connected successfully</h2>
          <p>Authorized account: @${xUser.username}</p>
          <p>You can close this window and return to UpCall.</p>
        </body></html>`
      );
  } catch (error) {
    console.error("X OAuth callback error:", error.message);

    return res
      .status(500)
      .send("X authorization failed. Please return to UpCall and try again.");
  }
}
