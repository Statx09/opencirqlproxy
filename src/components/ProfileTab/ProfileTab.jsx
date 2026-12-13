import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import useProfile from "../../hooks/useProfile";
import ExpressSection from "./ExpressSection";
import IntentSection from "./IntentSection";
import IdentitySection from "./IdentitySection";
import ProfileVerificationCard from "../ProfileVerificationCard";

export default function ProfileTab({ user, onViewCard, onProfileSaved, onShareToFeed }) {
  const [tab, setTab] = useState("profile");
  const [loading, setLoading] = useState(false);
  const [showPromotionModal, setShowPromotionModal] = useState(false);

  const {
    profile,
    loading: profileLoading,
    updateProfile,
    reload,
    uploadAvatar,
    uploadBanner,
    uploadGallery,
  } = useProfile(user?.id);

  /* ================= IDENTITY ================= */
  const [alias, setAlias] = useState("");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("ZA");
  const [bio, setBio] = useState("");

const [languages, setLanguages] = useState([]);

const [isAI, setIsAI] = useState(false);

const [aiPersonality, setAiPersonality] = useState("");

  /* ================= MEDIA ================= */
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [galleryUrls, setGalleryUrls] = useState([]);

  /* ================= EXPRESSIONS ================= */
 
const [expressions, setExpressions] = useState([]);
const [intents, setIntents] = useState([]);
const [topics, setTopics] = useState([]);

    /* ================= MONETIZATION ================= */
  const [paypal, setPaypal] = useState("");
  const [kofi, setKofi] = useState("");
  const [stripe, setStripe] = useState("");
  const [crypto, setCrypto] = useState("");
  const [cryptoNetwork, setCryptoNetwork] = useState("Solana");

  /* ================= PAYMENT SETTINGS ================= */
  const [paymentSettings, setPaymentSettings] = useState({
    currency: "USD",
    enabled: [],
    free: false,
    acceptTips: false,
    requestPayment: false,
    voice: { enabled: false, ratePerMinute: 0.60 },
    video: { enabled: false, ratePerMinute: 0.60 },
    messages: { enabled: false, ratePerMessage: 0.10 },
    pictures: { enabled: false, ratePerPicture: 0.50 },
    voiceNotes: { enabled: false, ratePerNote: 0.50 }
  });

/* ================= UPLOAD ================= */
    
const uploadImage = async (file, bucket) => {
  if (!file || !user?.id) return null;

  const ext = file.name.split(".").pop();
  const fileName = `${user.id}-${Date.now()}.${ext}`;

  // ONLY FILE NAME (NOT folder/bucket mixed in)
  const filePath = fileName;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    console.log("UPLOAD ERROR:", error);
    return null;
  }

  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(filePath);

  return data?.publicUrl || null;
};

  /* ================= PROFILE SYNC ================= */
useEffect(() => {
  console.log("PROFILE TAB USER:", user);
  console.log("PROFILE TAB USER ID:", user?.id);
  console.log("PROFILE TAB DATA:", JSON.stringify(profile, null, 2));

  if (!profile) return;

  setAlias(profile.alias || "");
  setHeadline(profile.headline || "");
  setLocation(profile.country || "ZA");

  setBio(profile.bio || "");

setLanguages(profile.languages || []);

setIsAI(profile.is_ai || false);

setAiPersonality(profile.ai_personality || "");

  setAvatarUrl(profile.avatar_url || "");
  setBannerUrl(profile.banner_url || "");
  setGalleryUrls(profile.gallery_urls || []);

setExpressions(profile.expression_badges || []);
setTopics(profile.topics || []);
  setIntents(
    Array.isArray(profile.intent_tags)
      ? profile.intent_tags
      : String(profile.intent_tags || "")
          .replace(/[{}"]/g, "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
  );

  const savedPayments = profile.payment_methods || {};

  setPaypal(
    savedPayments.paypal ||
    profile.paypal_link ||
    ""
  );

  setKofi(
    savedPayments.kofi ||
    ""
  );

  setStripe(
    savedPayments.stripe ||
    ""
  );

  setCrypto(
    savedPayments.usdc ||
    ""
  );

  setCryptoNetwork(
    savedPayments.usdcNetwork ||
    "Solana"
  );

  setPaymentSettings({
    currency: savedPayments.currency || "USD",
    enabled: Array.isArray(savedPayments.enabled)
      ? savedPayments.enabled
      : [],

    free: savedPayments.free ?? false,

    acceptTips:
      savedPayments.acceptTips ??
      savedPayments.tips ??
      false,

    requestPayment:
      savedPayments.requestPayment ??
      savedPayments.request_payment ??
      false,

    voice: { enabled: savedPayments.voice?.enabled ?? false, ratePerMinute: savedPayments.voice?.ratePerMinute ?? savedPayments.voice?.price ?? 0.60 },

    video: { enabled: savedPayments.video?.enabled ?? false, ratePerMinute: savedPayments.video?.ratePerMinute ?? savedPayments.video?.price ?? 0.60 },
    messages: { enabled: savedPayments.messages?.enabled ?? false, ratePerMessage: savedPayments.messages?.ratePerMessage ?? savedPayments.messages?.price ?? 0.10 },

      pictures: { enabled: savedPayments.pictures?.enabled ?? false, ratePerPicture: savedPayments.pictures?.ratePerPicture ?? 0.50 },
      voiceNotes: { enabled: savedPayments.voiceNotes?.enabled ?? false, ratePerNote: savedPayments.voiceNotes?.ratePerNote ?? 0.50 },  });
}, [profile]);

  /* ================= SAVE ================= */
  const saveProfile = async () => {
    if (!user?.id) return;
    setLoading(true);

    console.log("PAYMENT STATE AT SAVE:", JSON.stringify(paymentSettings, null, 2));
    console.log("VOICE STATE AT SAVE:", paymentSettings.voice);
    console.log("VIDEO STATE AT SAVE:", paymentSettings.video);
    const payload = {
  user_id: user.id,
  email: user.email || null,

  /* Identity */
  alias,
  headline,
  bio,

  country: location,
  languages,

  is_ai: isAI,
  ai_personality: aiPersonality,

  /* Media */
  avatar_url: avatarUrl,
  banner_url: bannerUrl,
  gallery_urls: galleryUrls,

  /* Expressions */
expression_badges: expressions,
  topics,
  intent_tags: intents,

  /* Monetization */
  paypal_link: paypal,
  /* Payment Settings */
  payment_methods: {
    currency: paymentSettings.currency,

    paypal: paypal.trim(),
    kofi: kofi.trim(),
    stripe: stripe.trim(),

    usdc: crypto.trim(),
    usdcNetwork: cryptoNetwork,

    free: paymentSettings.free,
    acceptTips: paymentSettings.acceptTips,
    requestPayment: paymentSettings.requestPayment,

    voice: {
      enabled: paymentSettings.voice?.enabled ?? false,      ratePerMinute: paymentSettings.voice?.ratePerMinute ?? 0.60,
    },

    video: {
      enabled: paymentSettings.video?.enabled ?? false,      ratePerMinute: paymentSettings.video?.ratePerMinute ?? 0.60,
    },

    messages: {
      enabled: paymentSettings.messages?.enabled ?? false,
      ratePerMessage: paymentSettings.messages?.ratePerMessage ?? 0.10,
    },

    pictures: {
      enabled: paymentSettings.pictures?.enabled ?? false,
      ratePerPicture: paymentSettings.pictures?.ratePerPicture ?? 0.50,
    },

    voiceNotes: {
      enabled: paymentSettings.voiceNotes?.enabled ?? false,
      ratePerNote: paymentSettings.voiceNotes?.ratePerNote ?? 0.50,
    },
    enabled: [
      ...(paypal.trim() ? ["paypal"] : []),
      ...(kofi.trim() ? ["kofi"] : []),
      ...(stripe.trim() ? ["stripe"] : []),
      ...(crypto.trim() ? ["usdc"] : []),
    ],
  },
updated_at: new Date().toISOString(),
};

    const { data, error } = await supabase
  .from("profiles")
  .upsert(payload, {
    onConflict: "user_id",
  })
  .select()
  .single();

console.log("PROFILE UPSERT RESULT:", JSON.stringify({ data, error }, null, 2));

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    await reload();
onProfileSaved?.();
alert("Profile saved");
  };

  return (
    <div style={wrap}>

      {/* ================= HERO ================= */}
<div style={hero}>

  {/* BANNER */}
  <div style={bannerBox}>
    <img
      src={bannerUrl || "https://via.placeholder.com/600x200"}
      style={banner}
    />

    <input
      type="file"
      accept="image/*"
      id="bannerUpload"
      style={{ display: "none" }}
      onChange={async (e) => {
        const file = e.target.files[0];
        const url = await uploadBanner(file);
        if (url) setBannerUrl(url);
      }}
    />

    <label htmlFor="bannerUpload" style={uploadBtnBanner}>
      Upload Banner
    </label>
  </div>
      {/* PROFILE ACTIONS */}
      {(onViewCard || onShareToFeed || profile?.profile_slug) && (
        <div style={{ ...logoutRow, gap: 8, flexWrap: "wrap" }}>
          {onViewCard && (
            <button type="button" onClick={onViewCard} style={uploadBtnSmall}>
              View My Card
            </button>
          )}

          {onShareToFeed && (
            <button
              type="button"
              disabled={!profile || loading}
              onClick={() => onShareToFeed(profile)}
              style={uploadBtnSmall}
            >
              Share to Feed
            </button>
          )}

          {profile?.profile_slug && (
            <button
              type="button"
              onClick={() => setShowPromotionModal(true)}
              style={uploadBtnSmall}
            >
              Promote My Profile
            </button>
          )}
        </div>
      )}
  {/* AVATAR */}
  <div style={avatarWrap}>
          <img
            src={avatarUrl || "https://via.placeholder.com/100"}
            style={avatar}
          />

          <input
            type="file"
            accept="image/*"
            id="avatarUpload"
            style={{ display: "none" }}
            onChange={async (e) => {
              const file = e.target.files[0];
              const url = await uploadAvatar(file);
if (url) setAvatarUrl(url);
            }}
          />

          <label htmlFor="avatarUpload" style={uploadBtnSmall}>
            Upload Avatar
          </label>
        </div>
      </div>

      {/* ================= TABS ================= */}
      <div style={tabs}>
        {["profile", "identity", "media", "payments", "verification"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              ...tabBtn,
            flex: "1 1 0",
            minWidth: 0,
            padding: "8px 2px",
            fontSize: "clamp(9px, 2.6vw, 12px)",
            whiteSpace: "nowrap",
              background: tab === t ? "#7c3aed" : "#222",
            }}
          >
            {t === "payments" ? "Call Rates" : t === "verification" ? "Verification" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === "verification" && <ProfileVerificationCard user={user} />}

      {/* ================= IDENTITY ================= */}
{tab === "profile" && (
  <IdentitySection
    alias={alias}
    setAlias={setAlias}

    headline={headline}
    setHeadline={setHeadline}

    location={location}
    setLocation={setLocation}

    bio={bio}
    setBio={setBio}

    languages={languages}
    setLanguages={setLanguages}

    topics={topics}
    setTopics={setTopics}

    isAI={isAI}
    setIsAI={setIsAI}

    aiPersonality={aiPersonality}
    setAiPersonality={setAiPersonality}
  />
)}

      {/* ================= EXPRESSIONS ================= */}

{tab === "identity" && (
  <>
    <IntentSection
      intents={intents}
      setIntents={setIntents}
    />

        
    <div
      style={{
        marginTop: 16,
        padding: 16,
        borderRadius: 16,
        background: "rgba(255,255,255,.04)",
        border: "1px solid rgba(255,255,255,.08)",
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: "#fff",
          marginBottom: 6,
        }}
      >
        Interests & Topics
      </div>

      <div
        style={{
          fontSize: 12,
          color: "#9ca3af",
          marginBottom: 10,
        }}
      >
        What do you like talking about?
      </div>

      <input
        type="text"
        placeholder="Add an interest and press Enter..."
        style={{
          width: "100%",
          padding: "10px 12px",
          borderRadius: 10,
          border: "1px solid rgba(255,255,255,.10)",
          background: "#111",
          color: "#fff",
          outline: "none",
          fontSize: 13,
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;

          e.preventDefault();

          const value = e.currentTarget.value.trim();

          if (!value) return;

          if (!topics.includes(value)) {
            setTopics([...topics, value]);
          }

          e.currentTarget.value = "";
        }}
      />

      {topics.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 7,
            marginTop: 10,
          }}
        >
          {topics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() =>
                setTopics(topics.filter((item) => item !== topic))
              }
              style={{
                padding: "6px 10px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,.12)",
                background: "rgba(255,255,255,.06)",
                color: "#fff",
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {topic}
            </button>
          ))}
        </div>
      )}
    </div>
<div style={{ marginTop: 16 }}>
      <ExpressSection
        expressions={expressions}
        setExpressions={setExpressions}
      />
    </div>
  </>
)}

{/* ================= MEDIA ================= */}

{tab === "media" && (
  <div style={section}>

    <div style={mediaGrid}>
      {[0, 1, 2, 3, 4].map((index) => {
        const image = galleryUrls[index];

        return (
          <div key={index} style={mediaSlot}>
            {image ? (
              <img
                src={image}
                style={mediaImage}
                alt={`Gallery ${index + 1}`}
              />
            ) : (
              <>
                <input
                  type="file"
                  accept="image/*"
                  id={`galleryUpload-${index}`}
                  style={{ display: "none" }}
                  onChange={async (e) => {
                    const file = e.target.files[0];

                    if (!file) return;

                    try {
                      const url = await uploadGallery(file, index);

                      if (url) {
                        setGalleryUrls((prev) => {
                          const updated = [...prev];
                          updated[index] = url;
                          return updated;
                        });
                      }
                    } catch (error) {
                      console.error("GALLERY UPLOAD ERROR:", error);
                      alert(error.message || "Gallery upload failed.");
                    }

                    e.target.value = "";
                  }}
                />

                <label
                  htmlFor={`galleryUpload-${index}`}
                  style={mediaAdd}
                >
                  <span style={mediaPlus}>+</span>
                  <span style={mediaAddText}>Add Photo</span>
                </label>
              </>
            )}
          </div>
        );
      })}
    </div>

    <p style={mediaCount}>
      {galleryUrls.filter(Boolean).length}/5 photos
    </p>

  </div>
)}

      {/* ================= MONETIZATION ================= */}
      {tab === "payments" && (
        <div style={section}>
          <div style={paymentCard}>

            <div style={paymentHeader}>
              <h3 style={paymentTitle}>Payments</h3>

              <select
                value={paymentSettings.currency}
                onChange={e =>
                  setPaymentSettings(prev => ({
                    ...prev,
                    currency: e.target.value,
                  }))
                }
                style={paymentCurrency}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="ZAR">ZAR</option>
                <option value="AUD">AUD</option>
                <option value="CAD">CAD</option>
                <option value="NZD">NZD</option>
              </select>
            </div>

            <div style={paymentMethods}>


              {/* VOICE CALLS */}
              <div style={rateCard}>
                <div style={rateHeader}>
                  <div>
                    <div style={paymentName}>Voice Calls</div>
                    <div style={mutedText}>
                      Allow people to request paid voice calls.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentSettings(prev => ({
                        ...prev,
                        voice: {
                          ...prev.voice,
                          enabled: !prev.voice?.enabled,
                        },
                      }))
                    }
                    style={toggleBtn(paymentSettings.voice?.enabled)}
                  >
                    {paymentSettings.voice?.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {paymentSettings.voice?.enabled && (
                  <div style={sliderGroup}>

                    <div style={sliderHeader}>
                      <span style={fieldLabel}>Rate per minute</span>

                      <strong style={sliderValue}>
                        {paymentSettings.currency}{" "}
                        {(paymentSettings.voice?.ratePerMinute ?? 0.60).toFixed(2)}
                        {" "} / min
                      </strong>
                    </div>

                    <input
                      type="range"
                      min="0.20"
                      max="1.00"
                      step="0.05"
                      value={paymentSettings.voice?.ratePerMinute ?? 0.60}
                      onChange={e =>
                        setPaymentSettings(prev => ({
                          ...prev,
                          voice: {
                            ...prev.voice,
                            ratePerMinute: Number(e.target.value),
                          },
                        }))
                      }
                      style={paymentSlider}
                    />

                    <div style={sliderScale}>
                      <span>{paymentSettings.currency} 0.20</span>
                      <span>{paymentSettings.currency} 0.40</span>
                      <span>{paymentSettings.currency} 0.60</span>
                      <span>{paymentSettings.currency} 0.80</span>
                      <span>{paymentSettings.currency} 1.00</span>
                    </div>

                    <div style={paymentRateHelp}>
                      Callers are charged based on the actual duration of the call.
                    </div>

                  </div>
                )}
              </div>

              {/* VIDEO CALLS */}
              <div style={rateCard}>
                <div style={rateHeader}>
                  <div>
                    <div style={paymentName}>Video Calls</div>
                    <div style={mutedText}>
                      Allow people to request paid video calls.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentSettings(prev => ({
                        ...prev,
                        video: {
                          ...prev.video,
                          enabled: !prev.video?.enabled,
                        },
                      }))
                    }
                    style={toggleBtn(paymentSettings.video?.enabled)}
                  >
                    {paymentSettings.video?.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {paymentSettings.video?.enabled && (
                  <div style={sliderGroup}>

                    <div style={sliderHeader}>
                      <span style={fieldLabel}>Rate per minute</span>

                      <strong style={sliderValue}>
                        {paymentSettings.currency}{" "}
                        {(paymentSettings.video?.ratePerMinute ?? 0.60).toFixed(2)}
                        {" "} / min
                      </strong>
                    </div>

                    <input
                      type="range"
                      min="0.20"
                      max="1.00"
                      step="0.05"
                      value={paymentSettings.video?.ratePerMinute ?? 0.60}
                      onChange={e =>
                        setPaymentSettings(prev => ({
                          ...prev,
                          video: {
                            ...prev.video,
                            ratePerMinute: Number(e.target.value),
                          },
                        }))
                      }
                      style={paymentSlider}
                    />

                    <div style={sliderScale}>
                      <span>{paymentSettings.currency} 0.20</span>
                      <span>{paymentSettings.currency} 0.40</span>
                      <span>{paymentSettings.currency} 0.60</span>
                      <span>{paymentSettings.currency} 0.80</span>
                      <span>{paymentSettings.currency} 1.00</span>
                    </div>

                    <div style={paymentRateHelp}>
                      Callers are charged based on the actual duration of the call.
                    </div>

                  </div>
                )}
              </div>
              {/* MESSAGES */}
              <div style={rateCard}>
                <div style={rateHeader}>
                  <div>
                    <div style={paymentName}>Messages</div>
                    <div style={mutedText}>
                      Allow people to send paid messages. Free when OFF.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentSettings(prev => ({
                        ...prev,
                        messages: {
                          ...prev.messages,
                          enabled: !prev.messages?.enabled,
                        },
                      }))
                    }
                    style={toggleBtn(paymentSettings.messages?.enabled)}
                  >
                    {paymentSettings.messages?.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {paymentSettings.messages?.enabled && (
                  <div style={sliderGroup}>
                    <div style={sliderHeader}>
                      <span style={fieldLabel}>Rate per message</span>
                      <strong style={sliderValue}>
                        {paymentSettings.currency}{" "}
                        {(paymentSettings.messages?.ratePerMessage ?? 0.10).toFixed(2)}
                      </strong>
                    </div>

                    <input
                      type="range"
                      min="0.05"
                      max="1.00"
                      step="0.05"
                      value={paymentSettings.messages?.ratePerMessage ?? 0.10}
                      onChange={e =>
                        setPaymentSettings(prev => ({
                          ...prev,
                          messages: {
                            ...prev.messages,
                            ratePerMessage: Number(e.target.value),
                          },
                        }))
                      }
                      style={paymentSlider}
                    />

                    <div style={sliderScale}>
                      <span>{paymentSettings.currency} 0.05</span>
                      <span>{paymentSettings.currency} 0.25</span>
                      <span>{paymentSettings.currency} 0.50</span>
                      <span>{paymentSettings.currency} 0.75</span>
                      <span>{paymentSettings.currency} 1.00</span>
                    </div>

                    <div style={paymentRateHelp}>
                      Each new message is charged at this rate.
                    </div>
                  </div>
                )}
              </div>
              {/* PICTURES */}
              <div style={rateCard}>
                <div style={rateHeader}>
                  <div>
                    <div style={paymentName}>Pictures</div>
                    <div style={mutedText}>
                      Allow people to send paid pictures. Free when OFF.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentSettings(prev => ({
                        ...prev,
                        pictures: {
                          ...prev.pictures,
                          enabled: !prev.pictures?.enabled,
                        },
                      }))
                    }
                    style={toggleBtn(paymentSettings.pictures?.enabled)}
                  >
                    {paymentSettings.pictures?.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {paymentSettings.pictures?.enabled && (
                  <div style={sliderGroup}>
                    <div style={sliderHeader}>
                      <span style={fieldLabel}>Rate per picture</span>
                      <strong style={sliderValue}>
                        {paymentSettings.currency}{" "}
                        {(paymentSettings.pictures?.ratePerPicture ?? 0.50).toFixed(2)}
                      </strong>
                    </div>

                    <input
                      type="range"
                      min="0.05"
                      max="5.00"
                      step="0.05"
                      value={paymentSettings.pictures?.ratePerPicture ?? 0.50}
                      onChange={e =>
                        setPaymentSettings(prev => ({
                          ...prev,
                          pictures: {
                            ...prev.pictures,
                            ratePerPicture: Number(e.target.value),
                          },
                        }))
                      }
                      style={paymentSlider}
                    />

                    <div style={sliderScale}>
                      <span>{paymentSettings.currency} 0.05</span>
                      <span>{paymentSettings.currency} 0.50</span>
                      <span>{paymentSettings.currency} 1.00</span>
                      <span>{paymentSettings.currency} 2.50</span>
                      <span>{paymentSettings.currency} 5.00</span>
                    </div>

                    <div style={paymentRateHelp}>
                      Each picture is charged at this rate.
                    </div>
                  </div>
                )}
              </div>

              {/* VOICE NOTES */}
              <div style={rateCard}>
                <div style={rateHeader}>
                  <div>
                    <div style={paymentName}>Voice Notes</div>
                    <div style={mutedText}>
                      Allow people to send paid voice notes. Free when OFF.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentSettings(prev => ({
                        ...prev,
                        voiceNotes: {
                          ...prev.voiceNotes,
                          enabled: !prev.voiceNotes?.enabled,
                        },
                      }))
                    }
                    style={toggleBtn(paymentSettings.voiceNotes?.enabled)}
                  >
                    {paymentSettings.voiceNotes?.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {paymentSettings.voiceNotes?.enabled && (
                  <div style={sliderGroup}>
                    <div style={sliderHeader}>
                      <span style={fieldLabel}>Rate per voice note</span>
                      <strong style={sliderValue}>
                        {paymentSettings.currency}{" "}
                        {(paymentSettings.voiceNotes?.ratePerNote ?? 0.50).toFixed(2)}
                      </strong>
                    </div>

                    <input
                      type="range"
                      min="0.05"
                      max="5.00"
                      step="0.05"
                      value={paymentSettings.voiceNotes?.ratePerNote ?? 0.50}
                      onChange={e =>
                        setPaymentSettings(prev => ({
                          ...prev,
                          voiceNotes: {
                            ...prev.voiceNotes,
                            ratePerNote: Number(e.target.value),
                          },
                        }))
                      }
                      style={paymentSlider}
                    />

                    <div style={sliderScale}>
                      <span>{paymentSettings.currency} 0.05</span>
                      <span>{paymentSettings.currency} 0.50</span>
                      <span>{paymentSettings.currency} 1.00</span>
                      <span>{paymentSettings.currency} 2.50</span>
                      <span>{paymentSettings.currency} 5.00</span>
                    </div>

                    <div style={paymentRateHelp}>
                      Each voice note is charged at this rate.
                    </div>
                  </div>
                )}
              </div>
              {/* USDC */}
              <div style={{
                ...paymentRow,
                borderBottom: "none",
                paddingBottom: 2,
              }}>
                <div style={paymentName}>USDC</div>

                <div style={paymentUsdc}>
                  <input
                    value={crypto}
                    onChange={e => setCrypto(e.target.value)}
                    style={paymentInput}
                    placeholder="Wallet address"
                  />

                  <select
                    value={cryptoNetwork}
                    onChange={e => setCryptoNetwork(e.target.value)}
                    style={paymentNetwork}
                  >
                    <option value="Solana">Solana</option>
                    <option value="TRC20">TRC20</option>
                    <option value="ERC20">ERC20</option>
                    <option value="BEP20">BEP20</option>
                    <option value="Polygon">Polygon</option>
                  </select>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
{/* ================= PROMOTE PROFILE MODAL ================= */}
{showPromotionModal && (
  <div
    style={{
      position: "fixed",
      inset: 0,
      zIndex: 1000000,
      background: "rgba(0,0,0,0.78)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    }}
    onClick={() => setShowPromotionModal(false)}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        width: "100%",
        maxWidth: 420,
        background: "#15151d",
        border: "1px solid #333",
        borderRadius: 18,
        padding: 22,
        color: "#fff",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <strong style={{ fontSize: 18 }}>Promote My Profile</strong>
        <button
          type="button"
          onClick={() => setShowPromotionModal(false)}
          style={{ background: "transparent", border: "none", color: "#aaa", fontSize: 23, cursor: "pointer" }}
        >
          ×
        </button>
      </div>

      <p style={{ color: "#aaa", fontSize: 13, marginBottom: 10 }}>
        Your personal Cirql profile link
      </p>

      <div style={{ display: "flex", gap: 8 }}>
        <input
          readOnly
          value={`${window.location.origin}/u/${profile?.profile_slug || ""}`}
          style={{
            flex: 1,
            minWidth: 0,
            padding: 11,
            borderRadius: 9,
            border: "1px solid #444",
            background: "#09090f",
            color: "#fff",
          }}
        />
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(`${window.location.origin}/u/${profile?.profile_slug || ""}`)}
          style={uploadBtnSmall}
        >
          Copy
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          const caption = `Connect with me on Cirql!\n${window.location.origin}/u/${profile?.profile_slug || ""}`;
          navigator.clipboard.writeText(caption);
        }}
        style={{ ...uploadBtnSmall, width: "100%", marginTop: 12 }}
      >
        Copy Promotional Caption
      </button>

      <button
        type="button"
        onClick={() => {
          const link = `${window.location.origin}/u/${profile?.profile_slug || ""}`;
          if (navigator.share) {
            navigator.share({
              title: `${profile?.alias || profile?.name || "My"} on Cirql`,
              text: "Connect with me on Cirql!",
              url: link,
            }).catch(() => {});
          } else {
            navigator.clipboard.writeText(link);
            alert("Your profile link has been copied.");
          }
        }}
        style={{ ...uploadBtnSmall, width: "100%", marginTop: 8 }}
      >
        Share Profile
      </button>
    </div>
  </div>
)}


      {/* ================= ACTIONS ================= */}
      <div style={actions}>
        <button onClick={saveProfile} style={saveBtn}>
          {loading ? "Saving..." : "Save Profile"}
        </button>

      </div>
    </div>
  );
}

/* ================= STYLES ================= */

const wrap = {
  padding: 16,
  background: "#0b1220",
  minHeight: "100vh",
  color: "#fff",
};

const hero = {
  position: "relative",
  marginBottom: 50,
};

const bannerBox = {
  position: "relative",
  width: "100%",
  height: 200,
  overflow: "hidden",
  borderRadius: 14,
};

const banner = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const avatarWrap = {
  position: "absolute",
  bottom: 5,
  left: 24,

  zIndex: 10,
  textAlign: "left",
};

const avatar = {
  width: 150,
  height: 150,
  borderRadius: "50%",
  border: "4px solid #fff",
  objectFit: "cover",
  background: "#111",
};

const uploadBtn = {
  position: "absolute",
  bottom: 10,
  right: 10,
  padding: "6px 10px",
  borderRadius: 8,
  background: "#7c3aed",
  color: "#fff",
  fontSize: 12,
  cursor: "pointer",
  border: "none",
};

const uploadBtnBanner = {
  position: "absolute",
  bottom: 10,
  right: 10,
  marginTop: 0,
  padding: "5px 8px",
  borderRadius: 6,
  background: "#333",
  color: "#fff",
  fontSize: 11,
  cursor: "pointer",
  border: "none",
};

const uploadBtnSmall = {
  marginTop: 6,
  padding: "5px 8px",
  borderRadius: 6,
  background: "#333",
  color: "#fff",
  fontSize: 11,
  cursor: "pointer",
  border: "none",
};

const tabs = {
  display: "flex",
  gap: 3,
  flexWrap: "nowrap",
  marginTop: 20,
  width: "100%",
  minWidth: 0,
};

const tabBtn = {
  padding: "6px 10px",
  borderRadius: 8,
  border: "none",
  color: "#fff",
  cursor: "pointer",
};

const section = {
  marginTop: 16,
};

const chip = {
  padding: "6px 10px",
  borderRadius: 999,
  border: "none",
  color: "#fff",
  marginRight: 6,
  marginTop: 6,
  cursor: "pointer",
};

const input = {
  width: "100%",
  marginTop: 10,
  padding: 10,
  borderRadius: 10,
  border: "1px solid #333",
  background: "#111",
  color: "#fff",
};

const actions = {
  display: "flex",
  gap: 10,
  marginTop: 20,
};

const compactPaymentToggle = (active) => ({
  flex: 1,
  padding: "10px 8px",
  borderRadius: 10,
  border: "1px solid #263244",
  background: active ? "rgba(124,58,237,.18)" : "#111827",
  color: "#fff",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
});

const compactPaymentRow = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 0",
  borderBottom: "1px solid #263244",
};

const compactPaymentStatus = {
  marginTop: 2,
  fontSize: 11,
  color: "#9ca3af",
};
const paymentHeader = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 4,
};

const paymentCurrency = {
  padding: "6px 28px 6px 8px",
  borderRadius: 8,
  border: "1px solid #263244",
  background: "#0b1220",
  color: "#fff",
  fontSize: 12,
  cursor: "pointer",
};

const paymentMethods = {
  marginTop: 10,
};

const paymentRow = {
  display: "grid",
  gridTemplateColumns: "110px minmax(0, 1fr)",
  alignItems: "center",
  gap: 12,
  padding: "10px 0",
  borderBottom: "1px solid #263244",
};

const paymentName = {
  fontSize: 13,
  fontWeight: 600,
  color: "#e5e7eb",
};

const paymentInput = {
  width: "100%",
  minWidth: 0,
  padding: "8px 10px",
  borderRadius: 8,
  border: "1px solid #263244",
  background: "#0b1220",
  color: "#fff",
  fontSize: 12,
  outline: "none",
  boxSizing: "border-box",
};

const paymentUsdc = {
  display: "flex",
  gap: 8,
  minWidth: 0,
};

const paymentNetwork = {
  flex: "0 0 105px",
  padding: "8px 6px",
  borderRadius: 8,
  border: "1px solid #263244",
  background: "#0b1220",
  color: "#fff",
  fontSize: 11,
  cursor: "pointer",
};
const paymentCard = {
  marginTop: 16,
  padding: 16,
  borderRadius: 14,
  background: "#111827",
  border: "1px solid #263244",
};

const paymentTitle = {
  margin: 0,
  fontSize: 18,
  fontWeight: 700,
};

const paymentHelp = {
  marginTop: 6,
  marginBottom: 14,
  color: "#9ca3af",
  fontSize: 13,
  lineHeight: 1.5,
};

const rateCard = {
  padding: 14,
  marginTop: 12,
  borderRadius: 12,
  background: "#0b1220",
  border: "1px solid #263244",
};

const rateHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
};

const sliderControls = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 18,
  marginTop: 16,
};

const sliderGroup = {
  width: "100%",
};

const sliderHeader = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 8,
};

const sliderValue = {
  fontSize: 14,
  fontWeight: 700,
  color: "#fff",
  whiteSpace: "nowrap",
};

const paymentSlider = {
  width: "100%",
  height: 5,
  cursor: "pointer",
  accentColor: "#22c55e",
};

const paymentRateHelp = {
  marginTop: 8,
  fontSize: 11,
  lineHeight: 1.4,
  color: "#9ca3af",
};
const sliderScale = {
  display: "flex",
  justifyContent: "space-between",
  marginTop: 5,
  fontSize: 10,
  color: "#6b7280",
};
const rateControls = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 10,
  marginTop: 12,
};

const fieldGroup = {
  minWidth: 0,
};

const fieldLabel = {
  display: "block",
  marginBottom: 5,
  fontSize: 12,
  color: "#9ca3af",
};

const selectInput = {
  width: "100%",
  padding: 10,
  borderRadius: 10,
  border: "1px solid #333",
  background: "#111",
  color: "#fff",
};

const mutedText = {
  marginTop: 3,
  fontSize: 12,
  color: "#9ca3af",
};

const toggleBtn = (enabled) => ({
  minWidth: 52,
  padding: "7px 10px",
  borderRadius: 8,
  border: "none",
  background: enabled ? "#22c55e" : "#374151",
  color: "#fff",
  fontSize: 11,
  fontWeight: 700,
  cursor: "pointer",
});

const paymentMethodRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "13px 0",
  borderBottom: "1px solid #263244",
};
const saveBtn = {
  flex: 1,
  padding: 12,
  background: "#22c55e",
  border: "none",
  borderRadius: 10,
  color: "#fff",
  fontWeight: 700,
};

const compactPriceWrap = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "0 9px",
  height: 34,
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,.12)",
  background: "rgba(255,255,255,.06)",
  color: "#aaa",
  fontSize: 12,
};

const compactPriceInput = {
  width: "100%",
  minWidth: 0,
  border: "none",
  outline: "none",
  background: "transparent",
  color: "#fff",
  fontSize: 13,
  fontWeight: 600,
};
const logoutBtn = {
  flex: 1,
  padding: 12,
  background: "#ef4444",
  border: "none",
  borderRadius: 10,
  color: "#fff",
};

const logoutTopBtn = {
  padding: "7px 13px",
  borderRadius: 9,
  border: "1px solid rgba(239,68,68,0.6)",
  background: "rgba(239,68,68,0.12)",
  color: "#ef4444",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const logoutRow = {
  display: "flex",
  justifyContent: "flex-end",
  marginTop: 8,
  marginBottom: 8,
};
const imageThumb = {
  width: 90,
  height: 90,
  borderRadius: 12,
  objectFit: "cover",
  cursor: "pointer",
  flexShrink: 0,
};

const mediaGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(5, 1fr)",
  gap: 8,
  marginTop: 12,
};

const mediaSlot = {
  aspectRatio: "1 / 1",
  borderRadius: 12,
  overflow: "hidden",
  background: "#111",
  border: "1px solid #333",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const mediaImage = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const mediaAdd = {
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  color: "#aaa",
};

const mediaPlus = {
  fontSize: 30,
  lineHeight: 1,
  color: "#7c3aed",
  fontWeight: 300,
};

const mediaAddText = {
  fontSize: 11,
  marginTop: 6,
};

const mediaCount = {
  color: "#888",
  fontSize: 12,
  textAlign: "left",
  marginTop: 8,
  marginBottom: 0,
};

































































































