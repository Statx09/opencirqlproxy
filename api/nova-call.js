
import { createClient } from "@supabase/supabase-js";


function getErrorResponse(message) {
  if (message.includes("Insufficient wallet balance")) {
    return {
      status: 402,
      error: "Insufficient wallet balance. Please top up to continue.",
    };
  }

  if (message.includes("active Nova session")) {
    return {
      status: 409,
      error: "You already have an active Nova session.",
    };
  }

  if (message.includes("Nova profile is invalid")) {
    return {
      status: 500,
      error: "Nova is not configured correctly.",
    };
  }

  return { status: 400, error: message };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
    const anamApiKey = process.env.ANAM_API_KEY;

    if (!supabaseUrl || !serviceRoleKey || !anonKey || !anamApiKey) {
      return res.status(500).json({
        error: "Nova service configuration is incomplete.",
      });
    }

    const bearer = req.headers.authorization?.match(
      /^Bearer\s+(.+)$/i
    )?.[1];

    if (!bearer) {
      return res.status(401).json({
        error: "Authentication required.",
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
    } = await authClient.auth.getUser(bearer);

    if (authError || !user) {
      return res.status(401).json({
        error: "Invalid or expired session.",
      });
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { action, sessionId, hostProfileId } = req.body || {};

    // STATUS: trial eligibility, billing rate and wallet balance.
    if (action === "status") {
      const [
        { data: profile, error: profileError },
        { data: settings, error: settingsError },
        { data: previousTrials, error: trialsError },
      ] = await Promise.all([
        adminClient
          .from("profiles")
          .select("balance")
          .eq("user_id", user.id)
          .maybeSingle(),

        adminClient
          .from("nova_billing_settings")
          .select("trial_enabled, trial_duration_seconds, rate_per_minute")
          .eq("id", true)
          .maybeSingle(),

        adminClient
          .from("nova_call_sessions")
          .select("id")
          .eq("caller_id", user.id)
          .eq("is_trial", true)
          .in("status", ["active", "completed"])
          .limit(1),
      ]);

      if (
        profileError ||
        settingsError ||
        trialsError ||
        !profile ||
        !settings
      ) {
        console.error("Nova status lookup failed:", {
          profileError,
          settingsError,
          trialsError,
        });

        return res.status(500).json({
          error: "Unable to load Nova billing information.",
        });
      }

      return res.status(200).json({
        success: true,
        walletBalance: Number(profile.balance || 0),
        trialAvailable:
  hostProfileId !== "20d4cd14-f7d7-410e-a0b4-99c11caf7bc6" &&
  settings.trial_enabled &&
  (previousTrials || []).length === 0,
trialDurationSeconds: settings.trial_duration_seconds,
ratePerMinute:
  hostProfileId === "20d4cd14-f7d7-410e-a0b4-99c11caf7bc6"
    ? 0
    : Number(settings.rate_per_minute),
      });
    }

    // START: authorize a trial or paid session, then obtain Anam token.
    if (action === "start") {
      if (!hostProfileId) {
        return res.status(400).json({
          error: "AI host profile was not provided.",
        });
      }

      const { data: aiHost, error: aiHostError } = await adminClient
        .from("profiles")
        .select("id, name, ai_provider, anam_persona_id")
        .eq("id", hostProfileId)
        .maybeSingle();

      if (aiHostError || !aiHost || aiHost.ai_provider !== "anam" || !aiHost.anam_persona_id) {
        return res.status(400).json({
          error: "AI host profile or Anam persona configuration is invalid.",
        });
      }
      
      const { data: session, error: startError } =
        await adminClient.rpc("nova_start_session", {
          p_caller_id: user.id,
          p_nova_profile_id: aiHost.id,
        });

      if (startError || !session?.session_id) {
        const result = getErrorResponse(
          startError?.message || "Unable to authorize Nova session."
        );

        console.error("Nova session authorization failed:", startError);

        return res.status(result.status).json({
          error: result.error,
        });
      }

      try {
        const anamResponse = await fetch(
          "https://api.anam.ai/v1/auth/session-token",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${anamApiKey}`,
            },
            body: JSON.stringify({
              personaConfig: {
              personaId: aiHost.anam_persona_id,
                },
            }),
            signal: AbortSignal.timeout(15000),
          }
        );

        if (!anamResponse.ok) {
          throw new Error(
            `Anam token request failed: ${anamResponse.status}`
          );
        }

        const anamData = await anamResponse.json();

        if (
          typeof anamData.sessionToken !== "string" ||
          !anamData.sessionToken
        ) {
          throw new Error("Anam returned an invalid session token.");
        }

        return res.status(200).json({
          success: true,
          sessionId: session.session_id,
          isTrial: session.is_trial,
          ratePerMinute: session.rate_per_minute,
          trialExpiresAt: session.trial_expires_at,
          sessionToken: anamData.sessionToken,
        });
      } catch (anamError) {
        // Failed startup must not consume the free trial.
        await adminClient.rpc("nova_end_session", {
          p_session_id: session.session_id,
          p_caller_id: user.id,
          p_failed: true,
        });

        console.error("Nova Anam startup failed:", anamError);

        return res.status(502).json({
          error: "Unable to connect to Nova. Please try again.",
        });
      }
    }

    // ACTIVATE: start the trial or paid clock after Nova connects.
    if (action === "activate") {
      if (
        typeof sessionId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)
      ) {
        return res.status(400).json({ error: "Invalid session ID." });
      }

      const { data, error } = await adminClient.rpc(
        "nova_activate_session",
        {
          p_session_id: sessionId,
          p_caller_id: user.id,
        }
      );

      if (error) {
        console.error("Nova session activation failed:", error);
        return res.status(400).json({
          error: "Unable to activate Nova billing.",
        });
      }

      return res.status(200).json({
        success: true,
        ...data,
      });
    }

    // HEARTBEAT: bill elapsed usage using the database clock.
    if (action === "heartbeat") {
      if (
        typeof sessionId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          sessionId
        )
      ) {
        return res.status(400).json({
          error: "Invalid session ID.",
        });
      }

      const { data, error } = await adminClient.rpc(
        "nova_bill_interval",
        {
          p_session_id: sessionId,
          p_caller_id: user.id,
        }
      );

      if (error) {
        console.error("Nova billing heartbeat failed:", error);

        return res.status(400).json({
          error: "Unable to process Nova call billing.",
        });
      }

      // Return the wallet balance after billing.
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("balance")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError || !profile) {
        console.error(
          "Nova heartbeat wallet lookup failed:",
          profileError
        );

        return res.status(500).json({
          error:
            "Billing was processed, but wallet balance could not be loaded.",
        });
      }

      return res.status(200).json({
        success: true,
        ...data,
        walletBalance: Number(profile.balance || 0),
      });
    }

    // STOP: settle final elapsed usage and close the session.
    if (action === "stop" || action === "fail") {
      if (
        typeof sessionId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          sessionId
        )
      ) {
        return res.status(400).json({
          error: "Invalid session ID.",
        });
      }

      const { data, error } = await adminClient.rpc(
        "nova_end_session",
        {
          p_session_id: sessionId,
          p_caller_id: user.id,
          p_failed: action === "fail",
        }
      );

      if (error) {
        console.error("Nova session settlement failed:", error);

        return res.status(400).json({
          error: "Unable to settle the Nova session.",
        });
      }

      // Return the wallet balance after settlement.
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("balance")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError || !profile) {
        console.error(
          "Nova settlement wallet lookup failed:",
          profileError
        );

        return res.status(500).json({
          error:
            "Session settled, but wallet balance could not be loaded.",
        });
      }

      return res.status(200).json({
        success: true,
        ...data,
        walletBalance: Number(profile.balance || 0),
      });
    }

    return res.status(400).json({
      error: "Invalid Nova call action.",
    });
  } catch (error) {
    console.error("Nova call API error:", error);

    return res.status(500).json({
      error: "Nova call service failed. Please try again.",
    });
  }
}

