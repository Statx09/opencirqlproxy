
import { createClient } from "@supabase/supabase-js";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";
const EXPECTED_X_USERNAME = "Cirlq_";
const SUPABASE_HOST = "pjllwvqutytxtskzxwka.supabase.co";
const X_API = "https://api.x.com/2";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

async function xRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });

  const raw = await response.text();
  let data = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    console.error("X API error:", response.status, data);
    throw new Error("X API request failed. Check account permissions and API access.");
  }

  return data;
}

async function getXAccessToken(adminClient) {
  const { data: token, error } = await adminClient
    .from("x_oauth_tokens")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !token) {
    throw new Error("Connect the official CIRQL X account first.");
  }

  if (token.x_username?.toLowerCase() !== EXPECTED_X_USERNAME.toLowerCase()) {
    throw new Error("The connected X account is not @Cirlq_.");
  }

  const scopes = String(token.granted_scopes || "").split(/\s+/);

  if (!scopes.includes("tweet.write") || !scopes.includes("media.write")) {
    throw new Error("X authorization is missing required permissions. Reconnect X.");
  }

  if (new Date(token.expires_at).getTime() > Date.now() + 60000) {
    return token.access_token;
  }

  const clientId = process.env.X_CLIENT_ID;
  const clientSecret = process.env.X_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("X client credentials are missing.");
  }

  const basic = Buffer.from(
    `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`
  ).toString("base64");

  const response = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: token.refresh_token,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const refreshed = await response.json();

  if (!response.ok || !refreshed.access_token) {
    throw new Error("X authorization expired. Reconnect the official account.");
  }

  const updated = {
    id: 1,
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token || token.refresh_token,
    expires_at: new Date(
      Date.now() + Number(refreshed.expires_in || 7200) * 1000
    ).toISOString(),
    granted_scopes: refreshed.scope || token.granted_scopes,
    x_user_id: token.x_user_id,
    x_username: token.x_username,
    updated_at: new Date().toISOString(),
  };

  const { error: saveError } = await adminClient
    .from("x_oauth_tokens")
    .upsert(updated, { onConflict: "id" });

  if (saveError) {
    throw new Error("Could not update X authorization.");
  }

  return refreshed.access_token;
}

async function uploadImage(accessToken, imageUrl) {
  const url = new URL(imageUrl);

  if (
    url.protocol !== "https:" ||
    url.hostname !== SUPABASE_HOST ||
    url.port ||
    url.username ||
    url.password ||
    !url.pathname.startsWith("/storage/v1/")
  ) {
    throw new Error("The submission image URL is not permitted.");
  }

  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error("Could not retrieve the submitted image.");
  }

  const contentType = (response.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (!["image/jpeg", "image/png"].includes(contentType)) {
    throw new Error("Only JPEG and PNG images are supported.");
  }

  const declaredSize = Number(response.headers.get("content-length") || 0);

  if (declaredSize > MAX_IMAGE_BYTES) {
    throw new Error("The image exceeds the 5 MB upload limit.");
  }

  const bytes = Buffer.from(await response.arrayBuffer());

  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error("The image is empty or exceeds the 5 MB upload limit.");
  }

  const initialized = await xRequest(`${X_API}/media/upload/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      media_type: contentType,
      total_bytes: bytes.length,
      media_category: "tweet_image",
    }),
  });

  const mediaId = initialized.data?.id;

  if (!mediaId) {
    throw new Error("X did not return an image upload ID.");
  }

  const chunkSize = 4 * 1024 * 1024;

  for (
    let offset = 0, segment = 0;
    offset < bytes.length;
    offset += chunkSize, segment++
  ) {
    const chunk = bytes.subarray(
      offset,
      Math.min(offset + chunkSize, bytes.length)
    );

    const form = new FormData();

    form.append("segment_index", String(segment));
    form.append(
      "media",
      new Blob([chunk], { type: contentType }),
      contentType === "image/png" ? "image.png" : "image.jpg"
    );

    const appended = await fetch(
      `${X_API}/media/upload/${encodeURIComponent(mediaId)}/append`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: form,
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!appended.ok) {
      console.error("X image upload failed:", await appended.text());
      throw new Error("X could not upload the submitted image.");
    }
  }

  const finalized = await xRequest(
    `${X_API}/media/upload/${encodeURIComponent(mediaId)}/finalize`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  let processing = finalized.data?.processing_info;

  for (let attempt = 0; processing && attempt < 10; attempt++) {
    if (processing.state === "succeeded") break;

    if (processing.state === "failed") {
      throw new Error("X could not process the image.");
    }

    await new Promise(resolve =>
      setTimeout(
        resolve,
        Math.min(Number(processing.check_after_secs || 1), 3) * 1000
      )
    );

    const statusUrl = new URL(`${X_API}/media/upload`);
    statusUrl.searchParams.set("command", "STATUS");
    statusUrl.searchParams.set("media_id", mediaId);

    const status = await xRequest(statusUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    processing = status.data?.processing_info;
  }

  if (processing && processing.state !== "succeeded") {
    throw new Error("X image processing has not completed.");
  }

  return mediaId;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  let adminClient;
  let lockedId = null;
  let xPostCreated = false;
  let xPostRequestStarted = false;

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      throw new Error("Supabase server configuration is incomplete.");
    }

    const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!bearer) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(bearer);

    if (authError || !user) {
      return res.status(401).json({ error: "Invalid session." });
    }

    if (user.id !== ADMIN_ID) {
      return res.status(403).json({ error: "Administrator access required." });
    }

    adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: admin, error: adminError } = await adminClient
      .from("app_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError || !admin) {
      return res.status(403).json({
        error: "Administrator authorization failed.",
      });
    }

    const submissionId = req.body?.submission_id;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (typeof submissionId !== "string" || !uuidPattern.test(submissionId)) {
      return res.status(400).json({ error: "Invalid submission ID." });
    }

    const { data: submission, error: submissionError } = await adminClient
      .from("pulse_x_submissions")
      .select("id, status_id, user_id, submission_status, x_post_id, x_publish_started_at")
      .eq("id", submissionId)
      .maybeSingle();

    if (submissionError || !submission) {
      return res.status(404).json({ error: "Submission not found." });
    }

    if (submission.submission_status !== "approved") {
      return res.status(409).json({
        error: "Only approved submissions can be published.",
      });
    }

    if (submission.x_post_id) {
      return res.status(409).json({
        error: "This submission has already been published.",
      });
    }

    if (submission.x_publish_started_at) {
      return res.status(409).json({
        error: "A publishing attempt is already recorded. Check X before retrying.",
      });
    }

    const { data: locked, error: lockError } = await adminClient
      .from("pulse_x_submissions")
      .update({
        x_publish_started_at: new Date().toISOString(),
      })
      .eq("id", submissionId)
      .eq("submission_status", "approved")
      .is("x_post_id", null)
      .is("x_publish_started_at", null)
      .select("id")
      .maybeSingle();

    if (lockError || !locked) {
      return res.status(409).json({
        error: "Could not acquire the publishing lock.",
      });
    }

    lockedId = submissionId;

    const [
      { data: post, error: postError },
      { data: profile, error: profileError },
    ] = await Promise.all([
      adminClient
        .from("live_statuses")
        .select("content, image_url")
        .eq("id", submission.status_id)
        .maybeSingle(),
      adminClient
        .from("profiles")
        .select("name")
        .eq("user_id", submission.user_id)
        .maybeSingle(),
    ]);

    if (postError || !post) {
      throw new Error("Could not retrieve the original CIRQL post.");
    }

    if (profileError) {
      throw new Error("Could not retrieve the creator profile.");
    }

    const creator = profile?.name?.trim() || "CIRQL member";
    const originalUrl =
      `https://joincirql.vercel.app/?pulse=${submission.status_id}`;

    const text = [
      String(post.content || "").trim(),
      `— ${creator} on CIRQL`,
      originalUrl,
    ].filter(Boolean).join("\n\n");

    if (!text.trim()) {
      throw new Error("The original post has no text.");
    }

    if (Array.from(text).length > 280) {
      throw new Error(
        "The post exceeds X's character limit. Shorten the original post before publishing."
      );
    }

    const xAccessToken = await getXAccessToken(adminClient);
    const payload = { text };

    if (post.image_url) {
      const mediaId = await uploadImage(xAccessToken, post.image_url);
      payload.media = { media_ids: [mediaId] };
    }

    xPostRequestStarted = true;

    const created = await xRequest(`${X_API}/tweets`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${xAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const xPostId = created.data?.id;

    if (!xPostId) {
      throw new Error("X did not return a published post ID.");
    }

    xPostCreated = true;

    const publishedUrl =
      `https://x.com/${EXPECTED_X_USERNAME}/status/${xPostId}`;

    const { error: saveError } = await adminClient
      .from("pulse_x_submissions")
      .update({
        submission_status: "published",
        published_url: publishedUrl,
        x_post_id: xPostId,
        reviewed_at: new Date().toISOString(),
        x_publish_started_at: null,
      })
      .eq("id", submissionId)
      .eq("submission_status", "approved")
      .is("x_post_id", null);

    if (saveError) {
      console.error("X post created but database update failed:", saveError.message);

      return res.status(500).json({
        error: `X published the post, but CIRQL could not save the result. Do not retry. Check ${publishedUrl}`,
      });
    }

    lockedId = null;

    return res.status(200).json({
      success: true,
      published_url: publishedUrl,
      x_post_id: xPostId,
    });
  } catch (error) {
    console.error("CIRQL X publishing error:", error.message);

    if (lockedId && !xPostRequestStarted && !xPostCreated && adminClient) {
      const { error: releaseError } = await adminClient
        .from("pulse_x_submissions")
        .update({ x_publish_started_at: null })
        .eq("id", lockedId)
        .is("x_post_id", null);

      if (releaseError) {
        console.error("Publishing lock release failed:", releaseError.message);
      }
    }

    return res.status(500).json({
      error: error.message || "Could not publish the CIRQL submission.",
    });
  }
}
