
import React, { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import ModalShell from "../ui/ModalShell";
import { useTheme } from "../../context/ThemeContext";

export default function ConversationRequestModal({
  onClose,
  onCreated,
}) {
  const { theme } = useTheme();

  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [messageRate, setMessageRate] = useState("0");
  const [voiceRate, setVoiceRate] = useState("0");
  const [videoRate, setVideoRate] = useState("0");
  const [budget, setBudget] = useState("10");
  const [acceptanceMode, setAcceptanceMode] = useState("instant");
  const [expiryHours, setExpiryHours] = useState("24");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const colors = {
    background: theme.background,
    surface: theme.surface,
    card: theme.card,
    text: theme.text,
    secondary: theme.textSecondary,
    border: theme.border,
    accent: theme.accent,
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    borderRadius: 10,
    border: `1px solid ${colors.border}`,
    background: colors.card,
    color: colors.text,
    fontSize: 14,
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    color: colors.text,
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 7,
  };

  const fieldStyle = {
    marginBottom: 16,
  };

  const buttonStyle = {
    padding: "12px 18px",
    borderRadius: 10,
    border: "none",
    background: colors.accent,
    color: "#fff",
    fontWeight: 700,
    cursor: submitting ? "wait" : "pointer",
    opacity: submitting ? 0.65 : 1,
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const message = Number(messageRate);
    const voice = Number(voiceRate);
    const video = Number(videoRate);
    const totalBudget = Number(budget);
    const expiry = Number(expiryHours);

    if (!topic.trim()) {
      setError("Please enter what you would like to talk about.");
      return;
    }

    if (
      ![message, voice, video].every(Number.isFinite) ||
      [message, voice, video].some((rate) => rate < 0) ||
      ![message, voice, video].some((rate) => rate > 0)
    ) {
      setError("Enter at least one positive rate. Other rates can be zero.");
      return;
    }

    if (
      !Number.isFinite(totalBudget) ||
      totalBudget <= 0 ||
      !Number.isFinite(expiry) ||
      expiry < 1 ||
      expiry > 168
    ) {
      setError("Check your budget and expiry period.");
      return;
    }

    setSubmitting(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "create_conversation_request",
        {
          p_topic: topic.trim(),
          p_description: description.trim() || null,
          p_acceptance_mode: acceptanceMode,
          p_offer_message_rate: message,
          p_offer_voice_rate: voice,
          p_offer_video_rate: video,
          p_budget_total: totalBudget,
          p_expiry_hours: expiry,
        }
      );

      if (rpcError) throw rpcError;

      if (!data?.success) {
        throw new Error(data?.message || "Could not create your request.");
      }

      await onCreated?.();
      onClose?.();
    } catch (err) {
      console.error("CREATE CONVERSATION REQUEST:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Create a Conversation Request"
      onClose={onClose}
      zIndex={100001}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          padding: 18,
          color: colors.text,
          background: colors.background,
          minHeight: "100%",
          boxSizing: "border-box",
        }}
      >
        <p style={{ color: colors.secondary, fontSize: 13, marginTop: 0 }}>
          Tell the community what you'd like to discuss and what you're
          offering for a conversation.
        </p>

        <div style={fieldStyle}>
          <label style={labelStyle}>Conversation topic *</label>
          <input
            style={inputStyle}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={120}
            placeholder="e.g. Looking for someone to practise English with"
            required
          />
          <div style={{ color: colors.secondary, fontSize: 11, marginTop: 5 }}>
            Maximum 120 characters
          </div>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>More details (optional)</label>
          <textarea
            style={{ ...inputStyle, minHeight: 90, resize: "vertical" }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            placeholder="What would you like to talk about?"
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Your offer (USD)</label>
          <p style={{ color: colors.secondary, fontSize: 12, marginTop: 0 }}>
            Set the amount you're offering for each interaction. Use zero
            for interaction types you aren't offering.
          </p>

          {[
            ["Message rate", messageRate, setMessageRate],
            ["Voice rate (per minute)", voiceRate, setVoiceRate],
            ["Video rate (per minute)", videoRate, setVideoRate],
          ].map(([label, value, setter]) => (
            <div key={label} style={{ marginBottom: 10 }}>
              <label style={labelStyle}>{label}</label>
              <input
                style={inputStyle}
                type="number"
                min="0"
                max="999999"
                step="0.0001"
                value={value}
                onChange={(e) => setter(e.target.value)}
              />
            </div>
          ))}
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Total conversation budget (USD) *</label>
          <input
            style={inputStyle}
            type="number"
            min="0.01"
            max="999999"
            step="0.01"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            required
          />
          <p style={{ color: colors.secondary, fontSize: 12 }}>
            This is your maximum total spend, including UpCall's 15% platform
            fee. Your available wallet balance will also limit spending.
          </p>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>How should people join?</label>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
            }}
          >
            {[
              ["instant", "Instant acceptance"],
              ["review", "Review interested people"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setAcceptanceMode(value)}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: `1px solid ${
                    acceptanceMode === value ? colors.accent : colors.border
                  }`,
                  background:
                    acceptanceMode === value ? colors.accent + "22" : colors.card,
                  color: colors.text,
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <p style={{ color: colors.secondary, fontSize: 12 }}>
            {acceptanceMode === "instant"
              ? "The first eligible person to accept gets the conversation."
              : "People can express interest. You'll choose who to connect with."}
          </p>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Request expires after</label>
          <select
            style={inputStyle}
            value={expiryHours}
            onChange={(e) => setExpiryHours(e.target.value)}
          >
            <option value="1">1 hour</option>
            <option value="6">6 hours</option>
            <option value="12">12 hours</option>
            <option value="24">24 hours</option>
            <option value="48">48 hours</option>
            <option value="72">3 days</option>
            <option value="168">7 days</option>
          </select>
        </div>

        {error && (
          <div
            style={{
              padding: 12,
              borderRadius: 9,
              background: "rgba(239,68,68,.12)",
              color: "#ef4444",
              fontSize: 13,
              marginBottom: 15,
            }}
          >
            {error}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            paddingBottom: 10,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            style={{
              ...buttonStyle,
              background: colors.card,
              color: colors.text,
              border: `1px solid ${colors.border}`,
            }}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting}
            style={buttonStyle}
          >
            {submitting ? "Publishing..." : "Publish request"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
