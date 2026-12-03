
import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

const ADMIN_ID = "36802a31-ed44-4b15-8b90-1790e950b893";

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

      setSubmissions(data || []);
    } catch (err) {
      setError(err.message || "Could not load CIRQL X submissions.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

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
                Consent recorded: {formatDate(submission.consent_at)}
                <br />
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
                 <button
  type="button"
  style={{
    ...styles.button,
    width: "100%",
    background: "#15803d",
    marginBottom: 10,
  }}
  disabled={!submission.post_content}
  onClick={() => {
    const url =
      "https://x.com/intent/tweet?text=" +
      encodeURIComponent(submission.post_content || "");
    window.location.assign(url);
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
