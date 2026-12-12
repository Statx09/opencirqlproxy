
import { createClient } from "@supabase/supabase-js";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";
const ALEX_PROFILE_ID = "20d4cd14-f7d7-410e-a0b4-99c11caf7bc6";
const ANAM_AVATAR_ID = "92b91f2a-4159-411f-b092-3e1b8663f6b9";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

async function downloadImage(url) {
  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("Anam returned an invalid image URL.");
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error("Unable to download an Anam image.");
  }

  const contentType = (response.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  const extension = extensions[contentType];

  if (!extension) {
    throw new Error("Anam returned an unsupported image format.");
  }

  const contentLength = Number(response.headers.get("content-length") || 0);

  if (contentLength > MAX_IMAGE_BYTES) {
    throw new Error("Anam image exceeds the 5 MB limit.");
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("Downloaded image is empty or too large.");
  }

  return { buffer, contentType, extension };
}

export default async function handler(req, res) {
  const origin = req.headers.origin;

  const allowedOrigins = [
    "http://localhost:5173",
    "https://joincirql.vercel.app",
  ];

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (!allowedOrigins.includes(origin)) {
    return res.status(403).json({ error: "Origin not allowed." });
  }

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
        error: "Server configuration is incomplete.",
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
      },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(bearer);

    if (authError || !user) {
      return res.status(401).json({
        error: "Invalid session.",
      });
    }

    if (user.id !== ADMIN_ID) {
      return res.status(403).json({
        error: "Administrator access required.",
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

    const anamResponse = await fetch(
      `https://api.anam.ai/v1/avatars/${ANAM_AVATAR_ID}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${anamApiKey}`,
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!anamResponse.ok) {
      console.error("Anam avatar request failed:", anamResponse.status);

      return res.status(502).json({
        error: "Unable to retrieve Alex's Anam avatar.",
      });
    }

    const avatar = await anamResponse.json();

    if (avatar.id !== ANAM_AVATAR_ID || !avatar.imageUrl) {
      return res.status(502).json({
        error: "Anam did not return Alex's expected avatar image.",
      });
    }

    const avatarImage = await downloadImage(avatar.imageUrl);

    const bannerImage = await downloadImage(
      avatar.landscapeImageUrl || avatar.imageUrl
    );

    const avatarPath = `alex-avatar.${avatarImage.extension}`;
    const bannerPath = `alex-banner.${bannerImage.extension}`;

    const { error: avatarUploadError } = await adminClient.storage
      .from("avatars")
      .upload(avatarPath, avatarImage.buffer, {
        contentType: avatarImage.contentType,
        cacheControl: "3600",
        upsert: true,
      });

    if (avatarUploadError) {
      console.error("Alex avatar upload failed:", avatarUploadError);

      return res.status(500).json({
        error: "Unable to save Alex's avatar.",
      });
    }

    const { error: bannerUploadError } = await adminClient.storage
      .from("banners")
      .upload(bannerPath, bannerImage.buffer, {
        contentType: bannerImage.contentType,
        cacheControl: "3600",
        upsert: true,
      });

    if (bannerUploadError) {
      console.error("Alex banner upload failed:", bannerUploadError);

      return res.status(500).json({
        error: "Unable to save Alex's banner.",
      });
    }

    const { data: avatarUrlData } = adminClient.storage
      .from("avatars")
      .getPublicUrl(avatarPath);

    const { data: bannerUrlData } = adminClient.storage
      .from("banners")
      .getPublicUrl(bannerPath);

    const { data: updatedProfile, error: updateError } =
      await adminClient
        .from("profiles")
        .update({
          avatar_url: avatarUrlData.publicUrl,
          banner_url: bannerUrlData.publicUrl,
        })
        .eq("id", ALEX_PROFILE_ID)
        .eq("ai_provider", "anam")
        .select("id, alias, avatar_url, banner_url")
        .single();

    if (updateError || !updatedProfile) {
      console.error("Alex profile update failed:", updateError);

      return res.status(500).json({
        error: "Images uploaded, but Alex's profile was not updated.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Alex's Anam images were saved successfully.",
      profile: updatedProfile,
    });
  } catch (error) {
    console.error("Alex avatar sync failed:", error);

    return res.status(500).json({
      error: "Alex image synchronization failed. Please try again.",
    });
  }
}
