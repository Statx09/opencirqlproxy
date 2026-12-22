
import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { toPng } from "html-to-image";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";

const SYNTHETIC_HOSTS = [
  { id: "fe861a4a-0d5a-487b-8b7b-d0030f775d3d", name: "Anushka" },
  { id: "bd1794be-2525-4d46-91e1-3f3c989210db", name: "Ardi Santoso" },
  { id: "444c117b-c321-4407-a1f1-b08cab589a92", name: "Arissa Binti Amir" },
  { id: "c6b3b92f-b9cc-4fbc-8e87-096ba0981423", name: "Devon Davis" },
  { id: "c81fcf69-71ab-4f9b-874c-002c63dac130", name: "Ece Demir" },
  { id: "d1a5225c-1397-4a85-aa1f-507db1d8727e", name: "Esihle Bala" },
  { id: "8e72a814-4671-4802-a1b1-1427d36853b6", name: "Kate L" },
  { id: "e102fbc7-7c37-4581-ae06-63243b90a06f", name: "Leah Van Heerden" },
  { id: "807546b9-b6c8-43ba-8ae8-e7602733d4d9", name: "Tamzyn Luvulots" },
];
const styles = {
  root: {
    padding: 16,
    color: "#f4f4f5",
    background: "#0b1220",
    minHeight: "100%",
  },
  toolbar: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
    marginBottom: 16,
  },
  select: {
    flex: 1,
    minWidth: 150,
    padding: "10px 12px",
    borderRadius: 9,
    color: "#fff",
    background: "#252832",
    border: "1px solid #454957",
  },
  button: {
    padding: "9px 13px",
    borderRadius: 9,
    border: "1px solid rgba(255,255,255,.16)",
    color: "#fff",
    background: "#30394b",
    cursor: "pointer",
    fontWeight: 650,
  },
  card: {
    padding: 15,
    marginBottom: 14,
    borderRadius: 13,
    border: "1px solid rgba(255,255,255,.12)",
    background: "rgba(255,255,255,.045)",
  },
  creator: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: "50%",
    objectFit: "cover",
    background: "#30394b",
  },
  image: {
    display: "block",
    width: "100%",
    maxHeight: 360,
    objectFit: "contain",
    borderRadius: 10,
    marginTop: 12,
    background: "#080b12",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 10,
    marginTop: 10,
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,.16)",
    color: "#fff",
    background: "#171d2a",
    font: "inherit",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  message: {
    padding: 12,
    marginBottom: 14,
    borderRadius: 9,
    background: "rgba(255,255,255,.06)",
    overflowWrap: "anywhere",
  },
};

function formatDate(value) {
  if (!value) return "-";

  return new Date(value).toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusColor(status) {
  switch (status) {
    case "approved":
      return "#86efac";
    case "rejected":
      return "#fca5a5";
    case "published":
      return "#93c5fd";
    default:
      return "#fcd34d";
  }
}

async function downloadCirqlXCard(submission) {
  const node = document.getElementById(
    `cirql-x-card-${submission.submission_id}`
  );

  if (!node) {
    alert("The Cirql card could not be found.");
    return;
  }

  try {
    const dataUrl = await toPng(node, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: "#0b1220",
    });

    const link = document.createElement("a");
    link.download = `cirql-${submission.post_type || "post"}-${submission.topic || "share"}.png`
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");

    link.href = dataUrl;
    link.click();
  } catch (error) {
    console.error("CIRQL X CARD EXPORT ERROR:", error);
    alert("Could not generate the Cirql card. Please try again.");
  }
}

export default function CirqlXAdminReview({ user }) {
  const [filter, setFilter] = useState("pending");
  const [submissions, setSubmissions] = useState([]);
  const [notes, setNotes] = useState({});
  const [publishedUrls, setPublishedUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [syncingAvatar, setSyncingAvatar] = useState(false);
  const [avatarSyncMessage, setAvatarSyncMessage] = useState("");
  const [requestHostId, setRequestHostId] = useState("");
  const [requestTopic, setRequestTopic] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestAcceptance, setRequestAcceptance] = useState("review");
  const [requestMessageRate, setRequestMessageRate] = useState("0.10");
  const [requestVoiceRate, setRequestVoiceRate] = useState("0.60");
  const [requestVideoRate, setRequestVideoRate] = useState("0.60");
  const [requestBudget, setRequestBudget] = useState("");
  const [requestExpiry, setRequestExpiry] = useState("24");

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "admin_list_pulse_x_submissions",
        {
          p_status: filter === "all" ? null : filter,
        }
      );

      if (rpcError) throw rpcError;

      const submissionRows = data || [];
      const requestStatusIds = submissionRows.filter((item) => item.post_type === "chat_request").map((item) => item.status_id);
      let requestRows = [];
      if (requestStatusIds.length > 0) {
        const { data: requests, error: requestError } = await supabase.from("conversation_requests").select("live_status_id, host_id, topic, description, acceptance_mode, offer_message_rate, offer_voice_rate, offer_video_rate, budget_total, currency, expires_at").in("live_status_id", requestStatusIds);
        if (requestError) throw requestError;
        requestRows = requests || [];
      }
      setSubmissions(submissionRows.map((item) => ({ ...item, conversation_request: requestRows.find((request) => request.live_status_id === item.status_id) || null })));
    } catch (err) {
      setError(err.message || "Could not load CIRQL X submissions.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  async function createSyntheticHostRequest(event) {
    event.preventDefault();
    if (workingId) return;

    setError("");
    setNotice("");

    if (!requestHostId) { setError("Please select a synthetic host."); return; }
    if (!requestTopic.trim()) { setError("Please enter a conversation topic."); return; }
    if (!requestBudget || Number(requestBudget) <= 0) { setError("Please enter a valid request budget."); return; }

    setWorkingId("creating");

    try {
      const { data, error: rpcError } = await supabase.rpc("admin_create_synthetic_host_conversation_request", {
        p_host_id: requestHostId,
        p_topic: requestTopic.trim(),
        p_description: requestDescription.trim() || null,
        p_acceptance_mode: requestAcceptance,
        p_offer_message_rate: Number(requestMessageRate),
        p_offer_voice_rate: Number(requestVoiceRate),
        p_offer_video_rate: Number(requestVideoRate),
        p_budget_total: Number(requestBudget),
        p_expiry_hours: Number(requestExpiry),
      });

      if (rpcError) throw rpcError;
      if (!data?.success) throw new Error("The request could not be created.");

      const selectedHost = SYNTHETIC_HOSTS.find((host) => host.id === requestHostId);
      setNotice(`Conversation Request successfully created for ${selectedHost?.name || "synthetic host"}. It is now pending review.`);
      setRequestTopic("");
      setRequestDescription("");
      setRequestBudget("");
      await loadSubmissions();
    } catch (err) {
      setError(err.message || "Could not create the Conversation Request.");
    } finally {
      setWorkingId("");
    }
  }
async function syncNikolaAvatar() {
  if (syncingAvatar) return;

  setSyncingAvatar(true);
  setAvatarSyncMessage("");

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Please sign in again.");
    }

    const response = await fetch("/api/anam-sync-nikola-avatar", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Nikola avatar sync failed.");
    }

    setAvatarSyncMessage(result.message || "Nikola's images synchronized successfully.");
  } catch (err) {
    setAvatarSyncMessage(err.message || "Nikola avatar sync failed.");
  } finally {
    setSyncingAvatar(false);
  }
}
  async function connectOfficialX() {
    if (connecting) return;

    setConnecting(true);
    setError("");
    setNotice("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Please sign in again before connecting X.");
      }

      const response = await fetch("/api/x-oauth-start", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok || !result.authorizationUrl) {
        throw new Error(result.error || "Could not start X authorization.");
      }

      window.location.assign(result.authorizationUrl);
    } catch (err) {
      setError(err.message || "Could not connect the official X account.");
      setConnecting(false);
    }
  }

  async function reviewSubmission(submission, decision) {
    if (workingId) return;

    const confirmed = window.confirm(
      decision === "approved"
        ? "Approve this submission? This will not publish it to X."
        : "Are you sure you want to reject this submission?"
    );

    if (!confirmed) return;

    setWorkingId(submission.submission_id);
    setError("");
    setNotice("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "admin_review_pulse_x_submission",
        {
          p_submission_id: submission.submission_id,
          p_decision: decision,
          p_note: notes[submission.submission_id] || null,
        }
      );

      if (rpcError) throw rpcError;

      setNotice(
        decision === "approved"
          ? "Submission approved. Publish it when ready."
          : "Submission rejected."
      );

      await loadSubmissions();
    } catch (err) {
      setError(err.message || "Could not update this submission.");
    } finally {
      setWorkingId("");
    }
  }

  async function publishToX(submission) {
    if (workingId) return;

    const confirmed = window.confirm(
      "Publish this approved submission to the official @Cirlq_ X account now?"
    );

    if (!confirmed) return;

    setWorkingId(submission.submission_id);
    setError("");
    setNotice("");

    try {
      const {
        data: sessionData,
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        throw new Error("Please sign in again before publishing to X.");
      }

      const response = await fetch("/api/x-publish", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submission_id: submission.submission_id,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Could not publish this submission to X."
        );
      }

      setNotice(
        result.published_url
          ? `Successfully published to X: ${result.published_url}`
          : "Successfully published to X."
      );

      await loadSubmissions();
    } catch (err) {
      setError(err.message || "Could not publish this submission to X.");
    } finally {
      setWorkingId("");
    }
  }

  async function markPublished(submission) {
    if (workingId) return;

    const url = (publishedUrls[submission.submission_id] || "").trim();

    if (!/^https:\/\/(www\.)?(x\.com|twitter\.com)\//i.test(url)) {
      setError("Enter a valid official X post URL before marking it published.");
      return;
    }

    const confirmed = window.confirm(
      "Confirm that you have manually published this post on the official CIRQL X account?"
    );

    if (!confirmed) return;

    setWorkingId(submission.submission_id);
    setError("");
    setNotice("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "admin_mark_pulse_x_published",
        {
          p_submission_id: submission.submission_id,
          p_published_url: url,
        }
      );

      if (rpcError) throw rpcError;

      setNotice("Publication URL saved and submission marked as published.");
      await loadSubmissions();
    } catch (err) {
      setError(err.message || "Could not record the publication.");
    } finally {
      setWorkingId("");
    }
  }

  if (user?.id !== ADMIN_ID) {
    return (
      <div style={{ padding: 20 }}>
        CIRQL X review access is not enabled for this account.
      </div>
    );
  }

  return (
    <div style={styles.root}>
      <div style={{ marginBottom: 15 }}>
        <div style={{ fontSize: 18, fontWeight: 750 }}>
          CIRQL X Submissions
        </div>
        <div style={{ fontSize: 12, opacity: 0.65, marginTop: 4 }}>
          Review community posts for the official CIRQL X account.
          Approve first, then publish separately when ready.
        </div>
      </div>

      <button
        type="button"
        style={{
          ...styles.button,
          width: "100%",
          marginBottom: 14,
          background: "#1d9bf0",
        }}
        onClick={connectOfficialX}
        disabled={connecting}
      >
        {connecting
          ? "Connecting to X..."
          : "Connect official @Cirlq_ account"}
      </button>
      <details style={{ marginBottom: 18, border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, background: "rgba(255,255,255,0.035)" }}>
        <summary style={{ cursor: "pointer", padding: 14, fontWeight: 750 }}>Create Synthetic Host Conversation Request</summary>
      <form onSubmit={createSyntheticHostRequest} style={{ marginBottom: 18, padding: 16, border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, background: "rgba(255,255,255,0.035)" }}>
        <div style={{ fontSize: 16, fontWeight: 750, marginBottom: 12 }}>Create Synthetic Host Conversation Request</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Synthetic host
            <select required style={styles.select} value={requestHostId} onChange={(event) => setRequestHostId(event.target.value)}>
              <option value="">Select a host</option>
              {SYNTHETIC_HOSTS.map((host) => <option key={host.id} value={host.id}>{host.name}</option>)}
            </select>
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Conversation topic
            <input required maxLength={120} style={styles.input} value={requestTopic} onChange={(event) => setRequestTopic(event.target.value)} placeholder="e.g. Casual chat and friendship" />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Acceptance mode
            <select style={styles.select} value={requestAcceptance} onChange={(event) => setRequestAcceptance(event.target.value)}>
              <option value="review">Review requests</option>
              <option value="instant">Instant acceptance</option>
            </select>
          </label>
        </div>
        <label style={{ display: "grid", gap: 5, fontSize: 12, marginTop: 10 }}>Description
          <textarea maxLength={2000} rows={3} style={styles.input} value={requestDescription} onChange={(event) => setRequestDescription(event.target.value)} placeholder="Describe the conversation..." />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginTop: 10 }}>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Message rate ($)
            <input type="number" min="0" step="0.0001" required style={styles.input} value={requestMessageRate} onChange={(event) => setRequestMessageRate(event.target.value)} />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Voice rate ($/min)
            <input type="number" min="0" step="0.0001" required style={styles.input} value={requestVoiceRate} onChange={(event) => setRequestVoiceRate(event.target.value)} />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Video rate ($/min)
            <input type="number" min="0" step="0.0001" required style={styles.input} value={requestVideoRate} onChange={(event) => setRequestVideoRate(event.target.value)} />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Request budget ($)
            <input type="number" min="0.01" step="0.01" required style={styles.input} value={requestBudget} onChange={(event) => setRequestBudget(event.target.value)} placeholder="e.g. 10.00" />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12 }}>Expiry
            <select style={styles.select} value={requestExpiry} onChange={(event) => setRequestExpiry(event.target.value)}>
              <option value="24">24 hours</option>
              <option value="48">48 hours</option>
              <option value="72">72 hours</option>
              <option value="168">7 days</option>
            </select>
          </label>
        </div>
        <div style={{ fontSize: 11, opacity: 0.7, marginTop: 10 }}>The request budget will be reserved from the admin wallet when you create the request.</div>
        <button type="submit" style={{ ...styles.button, marginTop: 12 }} disabled={Boolean(workingId)}>{workingId === "creating" ? "Creating request..." : "Create Conversation Request"}</button>
      </form>
      </details>

      <div style={styles.toolbar}>
        <select
          aria-label="Filter submissions"
          style={styles.select}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="pending">Pending review</option>
          <option value="approved">Approved - awaiting publication</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
          <option value="all">All submissions</option>
        </select>

        <button
          type="button"
          style={styles.button}
          onClick={loadSubmissions}
          disabled={loading || !!workingId}
        >
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" style={{ ...styles.message, color: "#fca5a5" }}>
          {error}
        </div>
      )}

      {notice && (
        <div role="status" style={{ ...styles.message, color: "#86efac" }}>
          {notice}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 20, opacity: 0.7 }}>
          Loading submissions...
        </div>
      ) : submissions.length === 0 ? (
        <div style={{ padding: 20, opacity: 0.65, textAlign: "center" }}>
          No submissions found in this category.
        </div>
      ) : (
        submissions.map((submission) => {
          const id = submission.submission_id;
          const creator =
            submission.creator_name ||
            submission.creator_alias ||
            "CIRQL member";

          return (
            <article key={id} style={styles.card}>
             {submission.post_type === "chat_request" && (
  <div
    id={`cirql-x-card-${submission.submission_id}`}
    style={{
      width: 540,
      maxWidth: "100%",
      boxSizing: "border-box",
      padding: 30,
      marginTop: 14,
      borderRadius: 22,
      background: "linear-gradient(145deg, #101b31, #080d18)",
      border: "1px solid #263854",
      color: "#ffffff",
      fontFamily: "Arial, sans-serif",
    }}
  >
    {(() => {
      const request = submission.conversation_request;
      const currency = request?.currency || "USD";
      const money = (value) => `${currency} ${Number(value).toFixed(2)}`;
      const expiry = request?.expires_at
        ? new Date(request.expires_at).toLocaleDateString()
        : null;

      return (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
            {submission.creator_avatar && (
              <img
                src={submission.creator_avatar}
                crossOrigin="anonymous"
                alt=""
                style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: "2px solid #38bdf8" }}
              />
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 21, fontWeight: 700 }}>{creator}</div>
              {submission.creator_alias && (
                <div style={{ color: "#94a3b8", fontSize: 15 }}>@{submission.creator_alias}</div>
              )}
            </div>
            <div style={{ color: "#38bdf8", fontWeight: 800, fontSize: 19, letterSpacing: 1 }}>CIRQL</div>
          </div>

          <div style={{ display: "inline-block", padding: "8px 14px", borderRadius: 30, background: "rgba(56,189,248,.14)", color: "#7dd3fc", fontSize: 14, fontWeight: 700 }}>
            CONVERSATION REQUEST
          </div>

          <div style={{ marginTop: 20, fontSize: 34, fontWeight: 750, lineHeight: 1.15 }}>
            {request?.topic || submission.topic}
          </div>

          <div style={{ marginTop: 12, fontSize: 20, lineHeight: 1.5, color: "#cbd5e1", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {request?.description || submission.post_content || ""}
          </div>

          <div style={{ marginTop: 24, padding: 18, borderRadius: 14, background: "rgba(255,255,255,.05)" }}>
            <div style={{ fontSize: 14, color: "#7dd3fc", fontWeight: 700, marginBottom: 12 }}>OFFERED RATES</div>
            {[
              ["Messages", request?.offer_message_rate, ""],
              ["Voice", request?.offer_voice_rate, "/min"],
              ["Video", request?.offer_video_rate, "/min"],
            ].map(([label, rate, suffix]) => (
              <div key={label} style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 17 }}>
                <span style={{ color: "#cbd5e1" }}>{label}</span>
                <strong>{Number(rate) > 0 ? `${money(rate)}${suffix}` : "Not offered"}</strong>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20, gap: 12 }}>
            <div>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>TOTAL BUDGET</div>
              <div style={{ fontSize: 27, fontWeight: 800, color: "#7dd3fc", marginTop: 4 }}>
                {request?.budget_total != null ? money(request.budget_total) : "Not specified"}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>ACCEPTANCE</div>
              <div style={{ fontWeight: 700, marginTop: 5 }}>
                {request?.acceptance_mode === "instant" ? "First eligible response" : "Requester review"}
              </div>
            </div>
          </div>

          {expiry && (
            <div style={{ marginTop: 20, paddingTop: 14, borderTop: "1px solid #263854", color: "#94a3b8", fontSize: 14 }}>
              Expires: {expiry}
            </div>
          )}

          <div style={{ marginTop: 22, paddingTop: 16, borderTop: "1px solid #263854", display: "flex", justifyContent: "space-between", color: "#94a3b8", fontSize: 14 }}>
            <span>Find your next conversation</span>
            <strong style={{ color: "#38bdf8" }}>CIRQL</strong>
          </div>
        </>
      );
    })()}
  </div>
)}
              <div style={styles.creator}>
                {submission.creator_avatar ? (
                  <img
                    src={submission.creator_avatar}
                    alt=""
                    style={styles.avatar}
                  />
                ) : (
                  <div style={styles.avatar} />
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{creator}</div>
                  {submission.creator_alias && (
                    <div style={{ fontSize: 12, opacity: 0.65 }}>
                      @{submission.creator_alias}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 750,
                    color: statusColor(submission.submission_status),
                    textTransform: "uppercase",
                  }}
                >
                  {submission.submission_status}
                </div>
              </div>

              <div style={{ fontSize: 12, opacity: 0.6 }}>
                Submitted: {formatDate(submission.created_at)}
              </div>

              {submission.post_content && (
                <div
                  style={{
                    marginTop: 12,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  }}
                >
                  {submission.post_content}
                </div>
              )}

              {submission.image_url && (
                <div>
                  <img
                    src={submission.image_url}
                    alt="Submitted CIRQL Feed post"
                    style={styles.image}
                  />
                  <a
                    href={submission.image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-block",
                      marginTop: 8,
                      color: "#93c5fd",
                      fontSize: 13,
                      textDecoration: "underline",
                    }}
                  >
                    Open original image
                  </a>
                </div>
              )}

              {!submission.post_content && !submission.image_url && (
                <div style={{ marginTop: 12, opacity: 0.65 }}>
                  Original post content is no longer available.
                </div>
              )}

              <div
                style={{
                  marginTop: 12,
                  paddingTop: 10,
                  borderTop: "1px solid rgba(255,255,255,.08)",
                  fontSize: 11,
                  opacity: 0.65,
                }}
              >
                {submission.conversation_request?.host_id ? (
                  <div>Admin-created synthetic host request</div>
                ) : (
                  <>
                    Consent recorded: {formatDate(submission.consent_at)}
                    <br />
                  </>
                )}
                Post created: {formatDate(submission.post_created_at)}
              </div>

              {submission.submission_status === "pending" && (
                <>
                  <textarea
                    aria-label="Reviewer note"
                    placeholder="Optional reviewer note"
                    rows={2}
                    style={styles.input}
                    value={notes[id] || ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [id]: event.target.value,
                      }))
                    }
                  />

                  <div style={styles.actions}>
                    <button
                      type="button"
                      style={{
                        ...styles.button,
                        background: "#166534",
                      }}
                      disabled={!!workingId}
                      onClick={() => reviewSubmission(submission, "approved")}
                    >
                      {workingId === id ? "Working..." : "Approve"}
                    </button>

                    <button
                      type="button"
                      style={{
                        ...styles.button,
                        background: "#7f1d1d",
                      }}
                      disabled={!!workingId}
                      onClick={() => reviewSubmission(submission, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                </>
              )}

              {submission.submission_status === "approved" && (
                <div style={{ marginTop: 14 }}>
                 {(submission.post_type === "chat_request" ||
  submission.post_type === "call_request") && (
  <button
    type="button"
    style={{
      ...styles.button,
      width: "100%",
      background: "#0369a1",
      marginBottom: 10,
    }}
    onClick={() => downloadCirqlXCard(submission)}
  >
    Download Cirql Card (PNG)
  </button>
 )}
<button
  type="button"
  style={{
    ...styles.button,
    width: "100%",
    background: "#15803d",
    marginBottom: 10,
  }}
  disabled={!submission.post_content || !submission.status_id}
  onClick={async () => {
    const xWindow = window.open("about:blank", "_blank");

    try {
      const { data: existing, error: lookupError } = await supabase
        .from("share_links")
        .select("code")
        .eq("status_id", submission.status_id)
        .maybeSingle();

      if (lookupError) throw lookupError;

      let code = existing?.code;

      if (!code) {
        const { data: created, error: createError } = await supabase
          .from("share_links")
          .insert({
            code: crypto.randomUUID().replace(/-/g, "").slice(0, 10),
            status_id: submission.status_id,
            created_by: user.id,
          })
          .select("code")
          .single();

        if (createError) throw createError;
        code = created.code;
      }

      const postUrl = `${window.location.origin}/go/${code}`;
      const xUrl = new URL("https://x.com/intent/tweet");
      xUrl.searchParams.set("text", `${submission.post_content}\n\n${postUrl}`);

      if (xWindow) {
        xWindow.location.href = xUrl.toString();
      } else {
        window.location.assign(xUrl.toString());
      }
    } catch (error) {
      xWindow?.close();
      console.error("CIRQL X SHORT LINK ERROR:", error);
      alert("Could not prepare the short link. Please try again.");
    }
  }}
>
  Publish manually on X
</button>
                  <button
                    type="button"
                    style={{
                      ...styles.button,
                      width: "100%",
                      background: "#1d9bf0",
                    }}
                    disabled={!!workingId}
                    onClick={() => publishToX(submission)}
                  >
                    {workingId === id ? "Publishing..." : "Publish to X"}
                  </button>

                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>
                      Manual publication fallback
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.65, marginTop: 4 }}>
                      Use this if you publish the post manually outside the app,
                      then paste its URL below.
                    </div>

                    <input
                      type="url"
                      aria-label="Published X post URL"
                      placeholder="https://x.com/CIRQL/..."
                      style={styles.input}
                      value={publishedUrls[id] || ""}
                      onChange={(event) =>
                        setPublishedUrls((current) => ({
                          ...current,
                          [id]: event.target.value,
                        }))
                      }
                    />

                    <div style={styles.actions}>
                      <button
                        type="button"
                        style={{
                          ...styles.button,
                          background: "#1d4ed8",
                        }}
                        disabled={!!workingId}
                        onClick={() => markPublished(submission)}
                      >
                        {workingId === id ? "Saving..." : "Record publication"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {submission.reviewer_note && (
                <div
                  style={{
                    marginTop: 12,
                    fontSize: 12,
                    opacity: 0.7,
                  }}
                >
                  Reviewer note: {submission.reviewer_note}
                </div>
              )}

              {submission.published_url && (
                <div style={{ marginTop: 12 }}>
                  <a
                    href={submission.published_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#93c5fd", fontSize: 13 }}
                  >
                    View published X post
                  </a>
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
