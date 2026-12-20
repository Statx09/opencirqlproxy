
import { createClient } from "@supabase/supabase-js";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";
const ALBERT_PROFILE_ID = "32ebec59-4c08-4c9b-9535-03219d265d2d";
const ANAM_AVATAR_ID = "f7d8508d-96fd-4ea8-89b3-a9451e5096f4";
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
        error: "Unable to retrieve Albert's Anam avatar.",
      });
    }

    const avatar = await anamResponse.json();

    if (avatar.id !== ANAM_AVATAR_ID || !avatar.imageUrl) {
      return res.status(502).json({
        error: "Anam did not return Albert's expected avatar image.",
      });
    }

    const avatarImage = await downloadImage(avatar.imageUrl);

    const bannerImage = await downloadImage(
      avatar.landscapeImageUrl || avatar.imageUrl
    );

    const avatarPath = `albert-avatar.${avatarImage.extension}`;
    const bannerPath = `albert-banner.${bannerImage.extension}`;

    const { error: avatarUploadError } = await adminClient.storage
      .from("avatars")
      .upload(avatarPath, avatarImage.buffer, {
        contentType: avatarImage.contentType,
        cacheControl: "3600",
        upsert: true,
      });

    if (avatarUploadError) {
      console.error("Albert avatar upload failed:", avatarUploadError);

      return res.status(500).json({
        error: "Unable to save Albert's avatar.",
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
      console.error("Albert banner upload failed:", bannerUploadError);

      return res.status(500).json({
        error: "Unable to save Albert's banner.",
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
        .eq("id", ALBERT_PROFILE_ID)
        .eq("ai_provider", "anam")
        .select("id, alias, avatar_url, banner_url")
        .single();

    if (updateError || !updatedProfile) {
      console.error("Albert profile update failed:", updateError);

      return res.status(500).json({
        error: "Images uploaded, but Albert's profile was not updated.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Albert's Anam images were saved successfully.",
      profile: updatedProfile,
    });
  } catch (error) {
    console.error("Albert avatar sync failed:", error);

    return res.status(500).json({
      error: "Albert image synchronization failed. Please try again.",
    });
  }
}



