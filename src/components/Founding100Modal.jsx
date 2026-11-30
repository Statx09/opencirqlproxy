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

export default function Founding100Modal({ user, onClose }) {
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
        "We couldn't load your membership details. Please try again."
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
        title: "Complete your CIRQL profile",
        description:
          "Build your profile and introduce yourself to the community.",
        complete: profileComplete,
        status: profileComplete ? "Complete" : "To do",
      },
      {
        number: "02",
        title: "Publish in CIRQL Live Feed",
        description:
          "Share an original post with the CIRQL community.",
        complete: false,
        status: "To be confirmed",
      },
      {
        number: "03",
        title: "Share your app feedback",
        description:
          "Publish feedback about your experience with CIRQL.",
        complete: false,
        status: "To be confirmed",
      },
      {
        number: "04",
        title: "Post on your personal Live Feed",
        description:
          "Publish an original post on your own profile feed.",
        complete: false,
        status: "To be confirmed",
      },
    ],
    [profileComplete]
  );

  const completedCount = requirements.filter(
    (item) => item.complete
  ).length;

  const allRequirementsComplete =
    completedCount === requirements.length;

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
        "Complete all four CIRQL requirements before applying."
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
      <ModalShell
        title="Founding 100"
        onClose={onClose}
      >
        <div
          style={{
            color: "#A7ADBF",
            padding: 24,
            fontSize: 12,
          }}
        >
          Loading your membership details…
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title="Founding 100"
      onClose={onClose}
    >
      <div style={ui.page}>
        <header style={ui.hero}>
          <div style={ui.eyebrow}>
            CIRQL · THE FIRST 100
          </div>

          <h2 style={ui.heading}>
            Help shape what comes next.
          </h2>

          <p
            style={{
              ...ui.muted,
              maxWidth: 440,
            }}
          >
            Join the people helping build CIRQL from the
            beginning. Complete the requirements, apply for
            review and activate your place if approved.
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: 15,
              flexWrap: "wrap",
            }}
          >
            <Pill tone="violet">
              Limited to 100 members
            </Pill>

            <Pill>Free to apply</Pill>
          </div>

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              right: -28,
              top: -42,
              width: 150,
              height: 150,
              borderRadius: "50%",
              border: "1px solid rgba(196,181,253,.12)",
              boxShadow:
                "0 0 0 20px rgba(196,181,253,.025), 0 0 0 42px rgba(196,181,253,.02)",
              pointerEvents: "none",
            }}
          />
        </header>

        {approval ? (
          <section
            style={{
              ...ui.panel,
              textAlign: "center",
              padding: "27px 18px",
              background:
                "linear-gradient(145deg,rgba(91,66,173,.22),rgba(255,255,255,.025))",
            }}
          >
            <div
              style={{
                color: "#C9BCFF",
                fontSize: 27,
              }}
            >
              ✦
            </div>

            <div
              style={{
                ...ui.eyebrow,
                marginTop: 8,
              }}
            >
              OFFICIAL FOUNDING MEMBER
            </div>

            <h3
              style={{
                margin: "8px 0 3px",
                fontSize: 19,
              }}
            >
              Your place is secured.
            </h3>

            <div
              style={{
                color: "#C9BCFF",
                fontSize: 48,
                fontWeight: 850,
                letterSpacing: "-.06em",
                lineHeight: 1.15,
              }}
            >
              #{approval.slot_number}
            </div>

            <p
              style={{
                ...ui.muted,
                marginTop: 8,
              }}
            >
              Your $49 activation payment has been verified.
              Welcome to the Founding 100.
            </p>

            <div
              style={{
                display: "inline-flex",
                marginTop: 15,
              }}
            >
              <Pill tone="violet">
                ✦ Founding Member
              </Pill>
            </div>
          </section>
        ) : (
          <>
            {!application && (
              <section style={ui.panel}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={ui.eyebrow}>
                      YOUR CHECKLIST
                    </div>

                    <h3 style={ui.sectionTitle}>
                      Four steps to apply
                    </h3>
                  </div>

                  <div
                    style={{
                      color: "#C9BCFF",
                      fontSize: 12,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {completedCount} of 4
                  </div>
                </div>

                <div
                  style={{
                    height: 5,
                    borderRadius: 99,
                    overflow: "hidden",
                    background: "rgba(255,255,255,.09)",
                    marginTop: 13,
                  }}
                >
                  <div
                    style={{
                      width: `${(completedCount / 4) * 100}%`,
                      height: "100%",
                      borderRadius: 99,
                      background:
                        "linear-gradient(90deg,#8B75D7,#C9BCFF)",
                      transition: "width 180ms ease",
                    }}
                  />
                </div>

                <div style={{ marginTop: 6 }}>
                  {requirements.map((item) => (
                    <Requirement
                      key={item.number}
                      {...item}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={loadApplicationData}
                  style={{
                    ...ui.secondary,
                    marginTop: 13,
                  }}
                >
                  Refresh checklist
                </button>
              </section>
            )}

            <section style={ui.panel}>
              <div style={ui.eyebrow}>WHY JOIN</div>

              <h3 style={ui.sectionTitle}>
                A place in CIRQL's early story.
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit,minmax(215px,1fr))",
                  gap: 16,
                  marginTop: 16,
                }}
              >
                <Benefit
                  icon="✦"
                  title="Lifetime Founding status"
                  description="Keep your recognised Founding Member status and exclusive profile badge."
                />

                <Benefit
                  icon="↗"
                  title="Early access & influence"
                  description="Get closer to new features and help shape the direction of CIRQL."
                />

                <Benefit
                  icon="◎"
                  title="Referral reward opportunities"
                  description="Take part in eligible Founding Member referral rewards as the programme develops."
                />

                <Benefit
                  icon="◈"
                  title="Earning opportunities"
                  description="Access eligible paid calls, conversations and content as earning features become available."
                />
              </div>

              <p
                style={{
                  ...ui.muted,
                  fontSize: 10,
                  marginTop: 15,
                }}
              >
                Rewards and earnings depend on eligible activity
                and the applicable programme terms. They are not
                guaranteed.
              </p>
            </section>

            {application ? (
              <section style={ui.panel}>
                <div style={ui.eyebrow}>
                  APPLICATION UPDATE
                </div>

                <h3 style={ui.sectionTitle}>
                  Your application is in review.
                </h3>

                <div
                  style={{
                    display: "grid",
                    gap: 0,
                    marginTop: 13,
                  }}
                >
                  {[
                    [
                      "Application",
                      statusLabel(application.application_status),
                    ],
                    [
                      "Social review",
                      statusLabel(application.x_verification_status),
                    ],
                    [
                      "Submitted",
                      application.submitted_at
                        ? new Date(
                            application.submitted_at
                          ).toLocaleDateString()
                        : "—",
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "10px 0",
                        borderBottom:
                          "1px solid rgba(255,255,255,.06)",
                        fontSize: 12,
                      }}
                    >
                      <span style={{ color: "#9DA4B7" }}>
                        {label}
                      </span>

                      <strong style={{ color: "#EEF0F7" }}>
                        {value}
                      </strong>
                    </div>
                  ))}
                </div>

                {canActivate ? (
                  <div style={{ marginTop: 17 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 30,
                          fontWeight: 850,
                        }}
                      >
                        ${ACTIVATION_FEE_USD}
                      </span>

                      <span
                        style={{
                          color: "#9DA4B7",
                          fontSize: 11,
                        }}
                      >
                        USD · one-time activation
                      </span>
                    </div>

                    <p
                      style={{
                        ...ui.muted,
                        margin: "5px 0 13px",
                      }}
                    >
                      You're approved. Complete activation to
                      secure your Founding 100 membership.
                    </p>

                    <button
                      type="button"
                      onClick={startActivationPayment}
                      disabled={paying}
                      style={ui.primary(paying)}
                    >
                      {paying
                        ? "Preparing secure payment…"
                        : "Activate my membership · $49"}
                    </button>
                  </div>
                ) : (
                  <p
                    style={{
                      ...ui.muted,
                      marginTop: 15,
                    }}
                  >
                    {application.application_status ===
                    "rejected"
                      ? "Your application was not approved. Please contact CIRQL if you need clarification."
                      : "Your application is being reviewed. The one-time $49 USD activation payment is only available after approval and social review."}
                  </p>
                )}

                <button
                  type="button"
                  onClick={loadApplicationData}
                  style={{
                    ...ui.secondary,
                    marginTop: 12,
                  }}
                >
                  Refresh application status
                </button>
              </section>
            ) : (
              <form
                onSubmit={submitApplication}
                style={{
                  display: "grid",
                  gap: 14,
                }}
              >
                <section style={ui.panel}>
                  <div style={ui.eyebrow}>
                    SOCIAL ACCOUNT
                  </div>

                  <h3 style={ui.sectionTitle}>
                    Show your support for CIRQL.
                  </h3>

                  <p
                    style={{
                      ...ui.muted,
                      marginTop: 5,
                    }}
                  >
                    Follow{" "}
                    <a
                      href={CIRQL_X_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        color: "#C9BCFF",
                        fontWeight: 800,
                        textDecoration: "none",
                      }}
                    >
                      @Cirlq_ on X ↗
                    </a>{" "}
                    and publish a public post about CIRQL,
                    tagging our account.
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gap: 12,
                      marginTop: 16,
                    }}
                  >
                    <div>
                      <label
                        htmlFor="founding-x-username"
                        style={ui.label}
                      >
                        X username
                      </label>

                      <input
                        id="founding-x-username"
                        style={ui.input}
                        value={username}
                        onChange={(e) =>
                          setUsername(e.target.value)
                        }
                        placeholder="@username"
                        maxLength={50}
                        autoComplete="off"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="founding-x-profile"
                        style={ui.label}
                      >
                        Your X profile URL
                      </label>

                      <input
                        id="founding-x-profile"
                        style={ui.input}
                        value={profileUrl}
                        onChange={(e) =>
                          setProfileUrl(e.target.value)
                        }
                        placeholder="https://x.com/username"
                        maxLength={300}
                        inputMode="url"
                        autoComplete="url"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="founding-x-post"
                        style={ui.label}
                      >
                        Link to your public CIRQL post
                      </label>

                      <input
                        id="founding-x-post"
                        style={ui.input}
                        value={xPostUrl}
                        onChange={(e) =>
                          setXPostUrl(e.target.value)
                        }
                        placeholder="Paste the direct link to your post"
                        maxLength={500}
                        inputMode="url"
                        autoComplete="url"
                      />
                    </div>
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 9,
                      marginTop: 15,
                      color: "#D4D8E4",
                      fontSize: 11,
                      lineHeight: 1.45,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={followsCirql}
                      onChange={(e) =>
                        setFollowsCirql(e.target.checked)
                      }
                      style={{
                        accentColor: "#A78BFA",
                        marginTop: 2,
                      }}
                    />

                    <span>
                      I confirm that I follow @Cirlq_ on X.
                    </span>
                  </label>

                  <p
                    style={{
                      ...ui.muted,
                      fontSize: 10,
                      marginTop: 12,
                    }}
                  >
                    A verification badge is not required. Your
                    public account and post will be reviewed
                    manually.
                  </p>
                </section>

                <section
                  style={{
                    ...ui.panel,
                    background:
                      "linear-gradient(125deg,rgba(91,66,173,.15),rgba(255,255,255,.025))",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={ui.eyebrow}>
                        APPLICATION FEE
                      </div>

                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 800,
                          marginTop: 5,
                        }}
                      >
                        No charge to apply
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: 850,
                        letterSpacing: "-.05em",
                      }}
                    >
                      $0
                    </div>
                  </div>

                  <div
                    style={{
                      height: 1,
                      background: "rgba(255,255,255,.08)",
                      margin: "14px 0",
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        color: "#A7ADBF",
                        fontSize: 11,
                      }}
                    >
                      One-time activation, if approved
                    </span>

                    <strong style={{ fontSize: 14 }}>
                      $49 USD
                    </strong>
                  </div>

                  <p
                    style={{
                      ...ui.muted,
                      fontSize: 10,
                      marginTop: 7,
                    }}
                  >
                    Payment is requested only after your
                    application and social details have been
                    approved.
                  </p>
                </section>

                {error && <Notice>{error}</Notice>}

                {success && (
                  <Notice tone="success">
                    {success}
                  </Notice>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting || !allRequirementsComplete
                  }
                  style={ui.primary(
                    submitting || !allRequirementsComplete
                  )}
                >
                  {submitting
                    ? "Submitting application…"
                    : allRequirementsComplete
                      ? "Submit Founding 100 application"
                      : `Complete ${4 - completedCount} more ${
                          4 - completedCount === 1
                            ? "step"
                            : "steps"
                        } to apply`}
                </button>

                <p
                  style={{
                    ...ui.muted,
                    textAlign: "center",
                    fontSize: 10,
                  }}
                >
                  Applying is free. No payment is taken at this
                  stage.
                </p>
              </form>
            )}
          </>
        )}

        {error && application && (
          <Notice>{error}</Notice>
        )}

        {success && application && (
          <Notice tone="success">
            {success}
          </Notice>
        )}
      </div>
    </ModalShell>
  );
}