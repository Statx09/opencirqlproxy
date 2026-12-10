import React, { useCallback, useEffect, useMemo, useState } from "react";
import ModalShell from "./ui/ModalShell";
import { supabase } from "../lib/supabaseClient";

const ACTIVATION_FEE_USD = 49;
const CIRQL_X_URL = "https://x.com/Cirlq_";

const ui = {
  page: {
    color: "#F4F5FA",
    display: "grid",
    gap: 16,
    padding: "2px 2px 12px",
  },
  hero: {
    position: "relative",
    overflow: "hidden",
    padding: "22px 20px",
    borderRadius: 18,
    border: "1px solid rgba(167,139,250,.22)",
    background:
      "linear-gradient(125deg, rgba(91,66,173,.25), rgba(25,34,57,.78) 58%, rgba(20,27,43,.95))",
  },
  eyebrow: {
    color: "#B9A7FF",
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: ".16em",
    textTransform: "uppercase",
  },
  heading: {
    margin: "9px 0 8px",
    fontSize: 26,
    lineHeight: 1.12,
    letterSpacing: "-.045em",
    fontWeight: 800,
  },
  muted: {
    color: "#A7ADBF",
    fontSize: 12,
    lineHeight: 1.55,
    margin: 0,
  },
  panel: {
    padding: 17,
    borderRadius: 16,
    background: "rgba(255,255,255,.035)",
    border: "1px solid rgba(255,255,255,.075)",
  },
  sectionTitle: {
    margin: "6px 0 5px",
    fontSize: 17,
    lineHeight: 1.25,
    letterSpacing: "-.025em",
    fontWeight: 750,
  },
  label: {
    display: "block",
    color: "#C3C8D6",
    fontSize: 11,
    fontWeight: 700,
    marginBottom: 7,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: 44,
    padding: "11px 13px",
    borderRadius: 10,
    border: "1px solid rgba(180,188,211,.18)",
    background: "rgba(7,12,24,.58)",
    color: "#F4F5FA",
    fontSize: 13,
    outline: "none",
  },
  primary: (disabled) => ({
    width: "100%",
    minHeight: 47,
    borderRadius: 11,
    border: "1px solid transparent",
    background: disabled
      ? "rgba(255,255,255,.12)"
      : "linear-gradient(100deg,#DAD2FF,#B9A7FF)",
    color: disabled ? "#9296A5" : "#19152B",
    fontSize: 13,
    fontWeight: 800,
    cursor: disabled ? "not-allowed" : "pointer",
  }),
  secondary: {
    width: "100%",
    minHeight: 39,
    padding: "9px 12px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,.12)",
    background: "rgba(255,255,255,.035)",
    color: "#D8DBE5",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
  },
};

function Pill({ children, tone = "neutral" }) {
  const tones = {
    neutral: {
      color: "#B7BDCD",
      background: "rgba(255,255,255,.06)",
    },
    success: {
      color: "#8DE0B0",
      background: "rgba(54,190,117,.11)",
    },
    violet: {
      color: "#C9BCFF",
      background: "rgba(167,139,250,.12)",
    },
  };

  return (
    <span
      style={{
        ...tones[tone],
        display: "inline-flex",
        alignItems: "center",
        borderRadius: 99,
        padding: "5px 9px",
        fontSize: 9,
        fontWeight: 800,
        letterSpacing: ".06em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

function Requirement({
  number,
  title,
  description,
  complete,
  status,
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 11,
        padding: "12px 0",
        borderBottom: "1px solid rgba(255,255,255,.065)",
      }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          borderRadius: 10,
          background: complete
            ? "rgba(54,190,117,.12)"
            : "rgba(255,255,255,.055)",
          color: complete ? "#8DE0B0" : "#A9AEC0",
          fontSize: 11,
          fontWeight: 800,
        }}
      >
        {complete ? "✓" : number}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            color: "#F0F1F7",
            fontSize: 12,
            fontWeight: 750,
          }}
        >
          {title}
        </div>

        <div
          style={{
            color: "#9299AD",
            fontSize: 10,
            lineHeight: 1.4,
            marginTop: 3,
          }}
        >
          {description}
        </div>
      </div>

      <Pill tone={complete ? "success" : "neutral"}>
        {status}
      </Pill>
    </div>
  );
}

function Benefit({ icon, title, description }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 11,
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          borderRadius: 10,
          color: "#C9BCFF",
          background: "rgba(167,139,250,.12)",
          fontSize: 15,
        }}
      >
        {icon}
      </div>

      <div style={{ minWidth: 0 }}>
        <div
          style={{
            color: "#F0F1F7",
            fontSize: 12,
            fontWeight: 750,
          }}
        >
          {title}
        </div>

        <p
          style={{
            ...ui.muted,
            fontSize: 10,
            marginTop: 3,
          }}
        >
          {description}
        </p>
      </div>
    </div>
  );
}

function Notice({ children, tone = "error" }) {
  const good = tone === "success";

  return (
    <div
      role={good ? "status" : "alert"}
      style={{
        color: good ? "#8DE0B0" : "#FFAAAA",
        background: good
          ? "rgba(54,190,117,.09)"
          : "rgba(239,68,68,.09)",
        border: `1px solid ${
          good
            ? "rgba(54,190,117,.2)"
            : "rgba(239,68,68,.2)"
        }`,
        borderRadius: 10,
        padding: "10px 12px",
        fontSize: 11,
        lineHeight: 1.45,
      }}
    >
      {children}
    </div>
  );
}

export default function Founding100Modal({ user, onClose, onOpenProfile, onOpenFeed }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);

  const [profileComplete, setProfileComplete] = useState(false);
  const [application, setApplication] = useState(null);
  const [approval, setApproval] = useState(null);

  const [username, setUsername] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [xPostUrl, setXPostUrl] = useState("");
  const [followsCirql, setFollowsCirql] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadApplicationData = useCallback(async () => {
    if (!user?.id) {
      setError("Please sign in to continue.");
      setLoading(false);
      return;
    }

    setError("");

    try {
      const [
        profileResult,
        applicationResult,
        approvalResult,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("profile_completed")
          .eq("user_id", user.id)
          .maybeSingle(),

        supabase
          .from("founding_100_applications")
          .select(
            "application_status, x_verification_status, submitted_at, x_post_url, x_follow_confirmed"
          )
          .eq("user_id", user.id)
          .maybeSingle(),

        supabase
          .from("founding_100_approvals")
          .select("slot_number, approved_at")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (profileResult.error) throw profileResult.error;
      if (applicationResult.error) throw applicationResult.error;
      if (approvalResult.error) throw approvalResult.error;

      setProfileComplete(
        profileResult.data?.profile_completed === true
      );

      setApplication(applicationResult.data || null);
      setApproval(approvalResult.data || null);
    } catch (err) {
      console.error("FOUNDING 100 LOAD ERROR:", err);
      setError(
        "Couldn't load Founding100. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadApplicationData();
  }, [loadApplicationData]);

  const requirements = useMemo(
    () => [
      {
        number: "01",
        title: "Complete your Cirql profile",
        description: "Add your photo, headline and introduction.",
        complete: profileComplete,
        status: profileComplete ? "Complete" : "To do",
      },
      {
        number: "02",
        title: "Introduce yourself on Cirql",
        description: "Publish an introduction or meaningful comment on Live Feed.",
        complete: false,
        status: "Reviewed after application",
      },
      {
        number: "03",
        title: "Share Cirql on X",
        description: "Publish a public post and tag @Cirlq_.",
        complete: false,
        status: "Reviewed after application",
      },
      {
        number: "04",
        title: "Activate your membership",
        description: "Pay $49 once approved to unlock Founding100 membership.",
        complete: false,
        status: "After approval",
      },
    ],
    [profileComplete]
  );
  const completedCount = requirements.filter(
    (item) => item.complete
  ).length;

  const allRequirementsComplete = profileComplete;

  const validateXDetails = () => {
    const cleanUsername = username.trim().replace(/^@+/, "");

    if (
      !cleanUsername ||
      !profileUrl.trim() ||
      !xPostUrl.trim()
    ) {
      setError(
        "Add your X username, profile link and public post link."
      );
      return null;
    }

    let parsedProfile;
    let parsedPost;

    try {
      parsedProfile = new URL(profileUrl.trim());
      parsedPost = new URL(xPostUrl.trim());
    } catch {
      setError("Please enter valid X profile and post links.");
      return null;
    }

    const validDomains = [
      "x.com",
      "www.x.com",
      "twitter.com",
      "www.twitter.com",
    ];

    const profileDomain =
      parsedProfile.hostname.toLowerCase();

    const postDomain =
      parsedPost.hostname.toLowerCase();

    const profileUsername = parsedProfile.pathname
      .split("/")
      .filter(Boolean)[0];

    const postParts = parsedPost.pathname
      .split("/")
      .filter(Boolean);

    const postUsername = postParts[0];

    const isDirectPost =
      postParts.length >= 3 &&
      postParts[1] === "status" &&
      /^\d+$/.test(postParts[2]);

    if (
      !validDomains.includes(profileDomain) ||
      !profileUsername ||
      profileUsername.toLowerCase() !==
        cleanUsername.toLowerCase()
    ) {
      setError(
        "Your X username must match your X profile link."
      );
      return null;
    }

    if (
      !validDomains.includes(postDomain) ||
      !isDirectPost ||
      !postUsername ||
      postUsername.toLowerCase() !==
        cleanUsername.toLowerCase()
    ) {
      setError(
        "Add the direct public post link from your X account."
      );
      return null;
    }

    if (!followsCirql) {
      setError("Please confirm that you follow CIRQL on X.");
      return null;
    }

    return {
      cleanUsername,
      cleanProfileUrl: profileUrl.trim(),
      cleanPostUrl: xPostUrl.trim(),
    };
  };

  const submitApplication = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!user?.id) {
      setError("Please sign in before applying.");
      return;
    }

    if (!allRequirementsComplete) {
      setError(
        "Complete your Cirql profile before applying."
      );
      return;
    }

    const xDetails = validateXDetails();

    if (!xDetails) return;

    setSubmitting(true);

    try {
      const { data, error: insertError } = await supabase
        .from("founding_100_applications")
        .insert({
          user_id: user.id,
          x_username: xDetails.cleanUsername,
          x_profile_url: xDetails.cleanProfileUrl,
          x_post_url: xDetails.cleanPostUrl,
          x_follow_confirmed: true,
        })
        .select(
          "application_status, x_verification_status, submitted_at, x_post_url, x_follow_confirmed"
        )
        .single();

      if (insertError) throw insertError;

      setApplication(data);

      setSuccess(
        "Your Founding 100 application has been submitted."
      );
    } catch (err) {
      console.error("FOUNDING 100 SUBMISSION ERROR:", err);

      setError(
        err.code === "23505"
          ? "You have already submitted an application."
          : err.message ||
            "Your application could not be submitted. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canActivate =
    application?.application_status === "approved" &&
    application?.x_verification_status === "verified" &&
    !approval;

  const startActivationPayment = async () => {
    setError("");
    setSuccess("");

    if (!canActivate) {
      setError(
        "Your application and social review must both be approved before payment."
      );
      return;
    }

    const paymentWindow = window.open(
      "about:blank",
      "founding_100_payment",
      "width=520,height=720"
    );

    if (!paymentWindow) {
      setError(
        "Please allow pop-ups to open the secure payment page."
      );
      return;
    }

    setPaying(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        throw new Error(
          "Your session has expired. Please sign in again."
        );
      }

      const response = await fetch(
        "/api/snapscan-create-payment",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            purpose: "founding_100_activation",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.paymentUrl) {
        throw new Error(
          result.error ||
            "We couldn't create your activation payment."
        );
      }

      paymentWindow.location.href = result.paymentUrl;

      setSuccess(
        "Your secure payment page has opened. Membership activates after payment is independently verified."
      );
    } catch (err) {
      console.error("FOUNDING 100 PAYMENT ERROR:", err);

      paymentWindow.close();

      setError(
        err.message || "Unable to start the activation payment."
      );
    } finally {
      setPaying(false);
    }
  };

  const statusLabel = (value) => {
    if (value === "approved") return "Approved";
    if (value === "rejected") return "Not approved";
    if (value === "verified") return "Reviewed";
    if (value === "pending") return "Under review";

    return "Awaiting review";
  };

  if (loading) {
    return (
      <ModalShell title="Founding100" onClose={onClose}>
        <div style={{ color: "#A7ADBF", padding: 20, fontSize: 12 }}>
          Loading...
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell title="Founding100" onClose={onClose}>
      <div style={{ ...ui.page, gap: 12 }}>
        {/* Progress tracker */}
        <section style={{
          ...ui.panel,
          padding: 14,
          display: "grid",
          gap: 10,
        }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>
            Your progress
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 7,
          }}>
            {[
              ["1", "Profile", profileComplete],
              ["2", "Live Feed", false],
              ["3", "Share on X", false],
              ["4", "Activate", Boolean(approval)],
            ].map(([number, label, complete]) => (
              <div key={number} style={{
                display: "grid",
                justifyItems: "center",
                gap: 6,
                minWidth: 0,
              }}>
                <div style={{
                  width: 27,
                  height: 27,
                  borderRadius: 20,
                  display: "grid",
                  placeItems: "center",
                  background: complete
                    ? "rgba(54,190,117,.16)"
                    : "rgba(124,58,237,.18)",
                  color: complete ? "#8DE0B0" : "#C9BCFF",
                  fontSize: 11,
                  fontWeight: 800,
                }}>
                  {complete ? "✓" : number}
                </div>
                <span style={{
                  color: "#A7ADBF",
                  fontSize: 10,
                  textAlign: "center",
                }}>
                  {label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Confirmed Founding100 benefits */}
        <section style={{
          ...ui.panel,
          padding: 14,
          display: "grid",
          gap: 10,
        }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>
            Founding100 benefits
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 9,
          }}>
            <div style={{
              background: "rgba(255,255,255,.04)",
              borderRadius: 10,
              padding: 11,
            }}>
              <div style={{
                color: "#C9BCFF",
                fontSize: 12,
                fontWeight: 800,
                marginBottom: 5,
              }}>
                Lifetime access
              </div>
              <div style={{ color: "#A7ADBF", fontSize: 11 }}>
                Lifetime free access to Cirql.
              </div>
            </div>
            <div style={{
              background: "rgba(255,255,255,.04)",
              borderRadius: 10,
              padding: 11,
            }}>
              <div style={{
                color: "#C9BCFF",
                fontSize: 12,
                fontWeight: 800,
                marginBottom: 5,
              }}>
                Founding100 number
              </div>
              <div style={{ color: "#A7ADBF", fontSize: 11 }}>
                Your numbered place is confirmed after approval and activation.
              </div>
            </div>
          </div>
        </section>

        {approval ? (
          <section style={{
            ...ui.panel,
            textAlign: "center",
            padding: 24,
          }}>
            <div style={{ fontSize: 30, color: "#C9BCFF" }}>âœ¦</div>
            <h3 style={{ fontSize: 19, margin: "10px 0" }}>
              Founding Member
            </h3>
            <div style={{
              fontSize: 46,
              fontWeight: 850,
              color: "#C9BCFF",
            }}>
              #{approval.slot_number}
            </div>
            <p style={ui.muted}>Membership activated.</p>
          </section>
        ) : (
          <>
            {!application && (
              <>
                <section style={{ ...ui.panel, padding: 15 }}>
                  <div style={{
                    fontSize: 14,
                    fontWeight: 800,
                    marginBottom: 8,
                  }}>
                    Application checklist
                  </div>

                  {[
                    ["1", "Complete your Cirql profile", profileComplete,
                      profileComplete ? "Done" : "Required"],
                    ["2", "Post an introduction or meaningful comment", false,
                      "Review"],
                    ["3", "Share Cirql on X and tag @Cirlq_", false,
                      "Link below"],
                    ["4", "Pay $49 after approval", false,
                      "Later"],
                  ].map(([number, label, complete, status], index) => (
                    <div key={number} style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 11,
                      padding: "12px 0",
                      borderBottom: index === 3
                        ? "none"
                        : "1px solid rgba(255,255,255,.07)",
                    }}>
                      <div style={{
                        width: 27,
                        height: 27,
                        flexShrink: 0,
                        borderRadius: 9,
                        display: "grid",
                        placeItems: "center",
                        background: complete
                          ? "rgba(54,190,117,.13)"
                          : "rgba(255,255,255,.06)",
                        color: complete ? "#8DE0B0" : "#B9A7FF",
                        fontSize: 11,
                        fontWeight: 800,
                      }}>
                        {complete ? "✓" : number}
                      </div>
                      <div style={{
                        flex: 1,
                        fontSize: 12,
                        color: "#F0F1F7",
                        fontWeight: 650,
                      }}>
                        {label}
                      </div>
                      <span style={{
                        fontSize: 10,
                        color: complete ? "#8DE0B0" : "#9299AD",
                      }}>
                        {status}
                      </span>
                    </div>
                  ))}
                                    <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    gap: 8,
                    marginTop: 10,
                  }}>
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      style={ui.secondary}
                    >
                      Open Identity Studio
                    </button>
                    <button
                      type="button"
                      onClick={onOpenFeed}
                      style={ui.secondary}
                    >
                      Open Live Feed
                    </button>
                  </div><button
                    type="button"
                    onClick={loadApplicationData}
                    style={{ ...ui.secondary, marginTop: 8 }}
                  >
                    Refresh profile
                  </button>
                </section>

                <form onSubmit={submitApplication} style={{
                  display: "grid",
                  gap: 12,
                }}>
                  <section style={{ ...ui.panel, padding: 15 }}>
                    <div style={{
                      fontSize: 14,
                      fontWeight: 800,
                      marginBottom: 13,
                    }}>
                      X account
                    </div>

                    <div style={{ display: "grid", gap: 11 }}>
                      <div>
                        <label htmlFor="founding-x-username" style={ui.label}>
                          X username
                        </label>
                        <input
                          id="founding-x-username"
                          style={ui.input}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="@username"
                          maxLength={50}
                          autoComplete="off"
                        />
                      </div>

                      <div>
                        <label htmlFor="founding-x-profile" style={ui.label}>
                          X profile link
                        </label>
                        <input
                          id="founding-x-profile"
                          style={ui.input}
                          value={profileUrl}
                          onChange={(e) => setProfileUrl(e.target.value)}
                          placeholder="https://x.com/username"
                          maxLength={300}
                          inputMode="url"
                        />
                      </div>

                      <div>
                        <label htmlFor="founding-x-post" style={ui.label}>
                          Your Cirql post link
                        </label>
                        <input
                          id="founding-x-post"
                          style={ui.input}
                          value={xPostUrl}
                          onChange={(e) => setXPostUrl(e.target.value)}
                          placeholder="Link to your public X post"
                          maxLength={500}
                          inputMode="url"
                        />
                      </div>
                    </div>

                    <label style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      marginTop: 14,
                      fontSize: 11,
                      color: "#D4D8E4",
                    }}>
                      <input
                        type="checkbox"
                        checked={followsCirql}
                        onChange={(e) => setFollowsCirql(e.target.checked)}
                        style={{ accentColor: "#A78BFA" }}
                      />
                      I follow @Cirlq_ on X
                    </label>
                  </section>

                  {!profileComplete && (
                    <p style={ui.muted}>
                      Complete your Cirql profile to apply.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !profileComplete}
                    style={ui.primary(submitting || !profileComplete)}
                  >
                    {submitting ? "Submitting..." : "Submit application"}
                  </button>
                </form>
              </>
            )}

            {application && (
              <section style={{ ...ui.panel, padding: 16 }}>
                <div style={{
                  fontSize: 14,
                  fontWeight: 800,
                  marginBottom: 12,
                }}>
                  Application status
                </div>

                {[
                  ["Application", statusLabel(application.application_status)],
                  ["X review", statusLabel(application.x_verification_status)],
                  ["Submitted", application.submitted_at
                    ? new Date(application.submitted_at).toLocaleDateString()
                    : "â€”"],
                ].map(([label, value]) => (
                  <div key={label} style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "10px 0",
                    borderBottom: "1px solid rgba(255,255,255,.07)",
                    fontSize: 12,
                  }}>
                    <span style={{ color: "#A7ADBF" }}>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}

                {canActivate && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{
                      fontSize: 25,
                      fontWeight: 850,
                      marginBottom: 12,
                    }}>
                      $49 USD
                    </div>
                    <button
                      type="button"
                      onClick={startActivationPayment}
                      disabled={paying}
                      style={ui.primary(paying)}
                    >
                      {paying ? "Preparing payment..." : "Activate membership"}
                    </button>
                  </div>
                )}

                {application.application_status === "rejected" && (
                  <p style={{ ...ui.muted, marginTop: 12 }}>
                    Application not approved.
                  </p>
                )}

                <button
                  type="button"
                  onClick={loadApplicationData}
                  style={{ ...ui.secondary, marginTop: 12 }}
                >
                  Refresh status
                </button>
              </section>
            )}
          </>
        )}

        {error && <Notice>{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}
      </div>
    </ModalShell>
  );
}
