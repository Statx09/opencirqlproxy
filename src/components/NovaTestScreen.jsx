
import React, { useEffect, useRef, useState } from "react";
import { createClient, AnamEvent } from "@anam-ai/js-sdk";
import { supabase } from "../lib/supabaseClient";

export default function NovaTestScreen({ user, host, onClose, onTopUp }) {
  const hostProfileId = host?.profile_id || (
  host?.ai_provider === "anam" ? host?.id : null
);
  const hostName = host?.name || "Nova";
  const clientRef = useRef(null);
  const sessionIdRef = useRef(null);
  const heartbeatRef = useRef(null);
  const displayTimerRef = useRef(null);
  const heartbeatBusyRef = useRef(false);
  const stoppingRef = useRef(false);
  const mountedRef = useRef(true);
  const callStartedAtRef = useRef(null);

  const [status, setStatus] = useState("Ready");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showTopUp, setShowTopUp] = useState(false);
  const [starting, setStarting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [videoExpanded, setVideoExpanded] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Billing information
  const [billingLoaded, setBillingLoaded] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [trialAvailable, setTrialAvailable] = useState(false);
  const [trialDurationSeconds, setTrialDurationSeconds] = useState(30);
  const [ratePerMinute, setRatePerMinute] = useState(0.60);
  const [isTrial, setIsTrial] = useState(false);
  const [trialExpiresAt, setTrialExpiresAt] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [amountCharged, setAmountCharged] = useState(0);
  const [hasCallSummary, setHasCallSummary] = useState(false);

  const requestNova = async (action, sessionId) => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Your Cirql session has expired. Please sign in again.");
    }

    const response = await fetch("/api/nova-call", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ action, sessionId, hostProfileId }),
    });

    const data = await response.json();

    if (!response.ok) {
      const err = new Error(data.error || "Nova call request failed.");
      err.status = response.status;
      throw err;
    }

    return data;
  };

  const formatMoney = (value) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(Number(value || 0));
  };

  const formatDuration = (seconds) => {
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const minutes = Math.floor(safeSeconds / 60);
    const remainingSeconds = safeSeconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  const clearHeartbeat = () => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }

    if (displayTimerRef.current) {
      clearInterval(displayTimerRef.current);
      displayTimerRef.current = null;
    }
  };

  const stopStream = async () => {
    const client = clientRef.current;
    clientRef.current = null;

    if (client) {
      try {
        await client.stopStreaming();
      } catch (err) {
        console.error("Nova stream cleanup error:", err);
      }
    }
  };

  const updateBillingFromResponse = (result) => {
    if (!result) return;

    if (result.walletBalance !== undefined) {
      setWalletBalance(Number(result.walletBalance));
    }

    if (result.amount_charged !== undefined) {
      setAmountCharged(Number(result.amount_charged));
    }

    if (result.duration_seconds !== undefined) {
      setElapsedSeconds(Number(result.duration_seconds));
    }
  };

  const finishSession = async (message = "", settle = true) => {
    if (stoppingRef.current) return;

    stoppingRef.current = true;
    clearHeartbeat();

    const sessionId = sessionIdRef.current;
    let settlementSucceeded = !sessionId || !settle;

    if (sessionId && settle) {
      try {
        const result = await requestNova("stop", sessionId);
        updateBillingFromResponse(result);
        settlementSucceeded = true;
      } catch (err) {
        console.error("Nova billing settlement error:", err);

        if (mountedRef.current) {
          setError(
            "Nova ended, but final billing confirmation failed. Please check your Cirql wallet before starting another call."
          );
        }
      }
    }

    if (settlementSucceeded) {
      sessionIdRef.current = null;
    }

    await stopStream();

    if (mountedRef.current) {
      setConnected(false);
      setIsMuted(false);
      setStarting(false);
      setStatus("Session ended");

      if (message) {
        setNotice(message);
        setShowTopUp(true);
      }

      if (settlementSucceeded && sessionId) {
        setHasCallSummary(true);
      }
    }

    stoppingRef.current = false;
  };

  const handleHeartbeat = async () => {
    if (
      heartbeatBusyRef.current ||
      stoppingRef.current ||
      !sessionIdRef.current
    ) {
      return;
    }

    heartbeatBusyRef.current = true;

    try {
      const result = await requestNova(
        "heartbeat",
        sessionIdRef.current
      );

      updateBillingFromResponse(result);

      if (result.should_end) {
        const message =
          result.reason === "trial_expired"
            ? "Your free test call has ended. Top up your Cirql wallet to continue talking with Nova."
            : result.reason === "insufficient_balance"
              ? "Your wallet balance is too low to continue. Top up your balance to start another call."
              : "Your Nova session has ended.";

        await finishSession(message, false);
      }
    } catch (err) {
      console.error("Nova heartbeat error:", err);

      await finishSession(
        "We lost contact with Nova's billing service. Your session has been stopped. Please check your wallet before calling again.",
        true
      );
    } finally {
      heartbeatBusyRef.current = false;
    }
  };

  const startHeartbeat = () => {
    clearHeartbeat();

    heartbeatRef.current = setInterval(handleHeartbeat, 1000);

    displayTimerRef.current = setInterval(() => {
      if (!callStartedAtRef.current || !mountedRef.current) return;

      const elapsed = Math.floor(
        (Date.now() - callStartedAtRef.current) / 1000
      );

      setElapsedSeconds(Math.max(0, elapsed));
    }, 1000);
  };

  const startSession = async () => {
    if (
      !user ||
      starting ||
      connected ||
      sessionIdRef.current ||
      stoppingRef.current
    ) {
      return;
    }

    setStarting(true);
    setError("");
    setNotice("");
    setShowTopUp(false);
    setHasCallSummary(false);
    setElapsedSeconds(0);
    setAmountCharged(0);
    setIsTrial(false);
    setTrialExpiresAt(null);
    callStartedAtRef.current = null;
    setStatus("Authorizing Nova call...");

    try {
      const data = await requestNova("start");

      if (!data.sessionId || !data.sessionToken) {
        throw new Error("Nova returned an incomplete session.");
      }

      sessionIdRef.current = data.sessionId;

      setIsTrial(Boolean(data.isTrial));
      setRatePerMinute(Number(data.ratePerMinute || 0.60));
      setTrialExpiresAt(data.trialExpiresAt || null);
      setTrialAvailable(false);
      setAmountCharged(0);
      setElapsedSeconds(0);


      const client = createClient(data.sessionToken);
      clientRef.current = client;

      client.addListener(AnamEvent.SESSION_READY, () => {
        if (mountedRef.current) {
          setStatus("Nova session is ready...");
        }
      });

            let activationStarted = false;

      client.addListener(AnamEvent.CONNECTION_ESTABLISHED, async () => {
        if (!mountedRef.current || activationStarted) return;
        activationStarted = true;

        const activationSessionId = sessionIdRef.current;

        try {
          const result = await requestNova("activate", activationSessionId);

          if (
            !mountedRef.current ||
            sessionIdRef.current !== activationSessionId ||
            stoppingRef.current
          ) return;

          callStartedAtRef.current = Date.now();
          setTrialExpiresAt(result.trial_expires_at || null);
          setConnected(true);
          setStarting(false);
          setStatus("Connected to Nova");
          startHeartbeat();
        } catch (err) {
          console.error("Nova activation failed:", err);

          if (mountedRef.current) {
            await finishSession(
              "Unable to activate Nova's billing session. Please try again.",
              true
            );
          }
        }
      });

      client.addListener(AnamEvent.VIDEO_PLAY_STARTED, () => {
        if (mountedRef.current) {
          setStatus("Nova is live. You can speak now.");
        }
      });

      client.addListener(AnamEvent.MIC_PERMISSION_GRANTED, () => {
        if (mountedRef.current) setError("");
      });

      client.addListener(AnamEvent.MIC_PERMISSION_DENIED, (message) => {
        if (mountedRef.current) {
          setError(`Microphone permission denied: ${message}`);
        }
      });

      client.addListener(AnamEvent.CONNECTION_CLOSED, () => {
        if (!stoppingRef.current) {
          finishSession("Nova's connection was closed.", true);
        }
      });

      setStatus("Connecting to Nova...");
      await client.streamToVideoElement("nova-anam-video");

      if (mountedRef.current) {
        setStarting(false);
      }
    } catch (err) {
      console.error("Nova start error:", err);

      const sessionId = sessionIdRef.current;
      clearHeartbeat();

      if (sessionId) {
        try {
          const result = await requestNova("fail", sessionId);
          updateBillingFromResponse(result);
          sessionIdRef.current = null;
        } catch (stopError) {
          console.error("Nova failed-start settlement error:", stopError);
        }
      }

      await stopStream();

      callStartedAtRef.current = null;

      if (mountedRef.current) {
        setConnected(false);
        setStarting(false);
        setStatus("Unable to start Nova");
        setError(err.message || "Something went wrong starting Nova.");

        if (err.status === 402) {
          setShowTopUp(true);
        }
      }
    }
  };

  const stopSession = async () => {
    await finishSession();
  };

  const toggleMicrophone = () => {
    const client = clientRef.current;
    if (!client) return;

    try {
      const audioState = isMuted
        ? client.unmuteInputAudio()
        : client.muteInputAudio();

      setIsMuted(audioState.isMuted);
    } catch (err) {
      console.error("Nova microphone error:", err);
      setError("Unable to change microphone settings.");
    }
  };

  const handleTopUp = async () => {
    await finishSession();

    if (onTopUp) onTopUp();
  };

  // Load the user's current trial eligibility, rate and wallet balance.
  useEffect(() => {
    mountedRef.current = true;

    const loadBillingStatus = async () => {
      try {
        const result = await requestNova("status");

        if (!mountedRef.current) return;

        setWalletBalance(Number(result.walletBalance || 0));
        setTrialAvailable(Boolean(result.trialAvailable));
        setTrialDurationSeconds(
          Number(result.trialDurationSeconds || 30)
        );
        setRatePerMinute(Number(result.ratePerMinute || 0.60));
        setBillingLoaded(true);
      } catch (err) {
        console.error("Nova billing status error:", err);

        if (mountedRef.current) {
          setError(err.message || "Unable to load Nova billing information.");
          setBillingLoaded(false);
        }
      }
    };

    loadBillingStatus();

    return () => {
      mountedRef.current = false;
      clearHeartbeat();

      const sessionId = sessionIdRef.current;
      sessionIdRef.current = null;

      if (sessionId) {
        requestNova("stop", sessionId).catch((err) => {
          console.error("Nova unmount billing settlement error:", err);
        });
      }

      const client = clientRef.current;
      clientRef.current = null;

      if (client) {
        client.stopStreaming().catch((err) => {
          console.error("Nova unmount cleanup error:", err);
        });
      }
    };
  }, []);

  const trialSecondsRemaining =
    isTrial && trialExpiresAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(trialExpiresAt).getTime() - Date.now()) / 1000
          )
        )
      : 0;

  if (!user) {
    return (
      <main style={styles.page}>
        <h1>{hostName} AI Host</h1>
        <p>Please sign in to Cirql first.</p>
        <button
          style={styles.button}
          onClick={() => window.location.assign("/")}
        >
          Go to Cirql sign in
        </button>
      </main>
    );
  }

  return (
    <main className="nova-page" style={styles.page}>
      <style>{`
        @media (max-width: 600px) {
          .nova-page {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100vh !important;
            height: 100dvh !important;
            min-height: 0 !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 14px 14px 20px !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            box-sizing: border-box !important;
          }

          .nova-header {
            position: relative !important;
            z-index: 4 !important;
            flex-shrink: 0 !important;
            margin-bottom: 0 !important;
            min-height: 58px !important;
          }

          .nova-billing {
            position: relative !important;
            z-index: 4 !important;
            flex-shrink: 0 !important;
            margin-top: 10px !important;
            padding: 10px 12px !important;
            font-size: 12px !important;
          }

          .nova-video-panel {
            position: absolute !important;
            inset: 180px 0 112px !important;
            width: 100% !important;
            height: auto !important;
            aspect-ratio: unset !important;
            border-radius: 0 !important;
            background: #080b12 !important;
          }

          .nova-video-panel video {
            object-fit: contain !important;
          }

          .nova-controls {
            position: fixed !important;
            z-index: 5 !important;
            bottom: max(18px, env(safe-area-inset-bottom)) !important;
            left: 12px !important;
            right: 12px !important;
            display: grid !important;
            grid-template-columns: 1fr 1fr 1fr !important;
            gap: 8px !important;
            margin: 0 !important;
          }

          .nova-controls button {
            min-height: 50px !important;
            padding: 10px 5px !important;
            font-size: 12px !important;
            font-weight: 700 !important;
          }

          .nova-error,
          .nova-notice {
            position: relative !important;
            z-index: 6 !important;
            flex-shrink: 0 !important;
            font-size: 12px !important;
          }

          .nova-topup {
            position: fixed !important;
            z-index: 7 !important;
            bottom: 86px !important;
            left: 14px !important;
            right: 14px !important;
            width: calc(100% - 28px) !important;
            min-height: 46px !important;
          }

          .nova-back {
            position: fixed !important;
            z-index: 6 !important;
            top: 16px !important;
            right: 14px !important;
            margin: 0 !important;
            padding: 7px 10px !important;
            font-size: 11px !important;
          }

          .nova-note {
            display: none !important;
          }
                }

        .nova-video-expanded {
          position: fixed !important;
          inset: 0 !important;
          z-index: 100 !important;
          width: 100vw !important;
          height: 100vh !important;
          height: 100dvh !important;
          max-width: none !important;
          aspect-ratio: unset !important;
          border-radius: 0 !important;
          background: #000 !important;
        }

         .nova-video-expanded video {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover !important;
        }
      `}</style>

      <div className="nova-header" style={styles.header}>
        <div>
          <h1 style={styles.title}>{hostName}</h1>
          <p style={styles.subtitle}>Your AI Conversation Host</p>
        </div>
        <span style={styles.status}>{status}</span>
      </div>

      {/* Customer billing information */}
      <section className="nova-billing" style={styles.billingPanel}>
        <div style={styles.billingTop}>
          <strong style={styles.billingHeading}>Your {hostName} session</strong>
          <span style={styles.billingWallet}>
            Wallet:{" "}
            {walletBalance === null
              ? "Loading..."
              : formatMoney(walletBalance)}
          </span>
        </div>

        {!billingLoaded ? (
          <p style={styles.billingText}>
            Loading your billing information...
          </p>
        ) : (
          <>
            {!connected && !starting && !hasCallSummary && (
              <div style={styles.billingText}>
                {trialAvailable ? (
                  <>
                    <strong style={styles.freeText}>
                      {trialDurationSeconds}-second free trial available
                    </strong>
                    <span>
                      {" "}Then {formatMoney(ratePerMinute)} per minute.
                    </span>
                  </>
                ) : (
                  <>
                    <strong>
                      {formatMoney(ratePerMinute)} per minute
                    </strong>
                    <span> — billed per second.</span>
                  </>
                )}
              </div>
            )}

            {starting && (
              <p style={styles.billingText}>
                {isTrial
                  ? "Your free trial is being connected..."
                  : `Paid rate: ${formatMoney(ratePerMinute)} per minute.`}
              </p>
            )}

            {(connected || hasCallSummary) && (
              <div style={styles.billingGrid}>
                <div>
                  <span style={styles.metricLabel}>Call duration</span>
                  <strong style={styles.metricValue}>
                    {formatDuration(elapsedSeconds)}
                  </strong>
                </div>

                <div>
                  <span style={styles.metricLabel}>
                    {isTrial ? "Trial remaining" : "Call charge"}
                  </span>
                  <strong
                    style={{
                      ...styles.metricValue,
                      color: isTrial ? "#4ade80" : "#fff",
                    }}
                  >
                    {isTrial
                      ? connected
                        ? formatDuration(trialSecondsRemaining)
                        : "Free"
                      : formatMoney(amountCharged)}
                  </strong>
                </div>

                <div>
                  <span style={styles.metricLabel}>Wallet balance</span>
                  <strong style={styles.metricValue}>
                    {walletBalance === null
                      ? "—"
                      : formatMoney(walletBalance)}
                  </strong>
                </div>
              </div>
            )}

            {connected && (
              <p style={styles.billingFootnote}>
                {isTrial
                  ? "Your trial is free. Paid billing begins after the trial."
                  : `${formatMoney(ratePerMinute)} per minute, billed per second. Charges shown are confirmed by Cirql.`}
              </p>
            )}

            {hasCallSummary && (
              <p style={styles.summaryText}>
                Session finished. Final charge:{" "}
                <strong>{formatMoney(amountCharged)}</strong>
              </p>
            )}
          </>
        )}
      </section>

      <div
  className={`nova-video-panel${videoExpanded ? " nova-video-expanded" : ""}`}
  style={styles.videoPanel}
>
  <video
    id="nova-anam-video"
    autoPlay
    playsInline
    style={styles.video}
  />

  {connected && (
    <button
      type="button"
      onClick={() => setVideoExpanded((current) => !current)}
      style={{
        position: "absolute",
        top: 14,
        right: 14,
        zIndex: 20,
        padding: "10px 15px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.3)",
        background: "rgba(10,15,25,0.85)",
        color: "#fff",
        fontWeight: 700,
        cursor: "pointer",
      }}
    >
      {videoExpanded ? "Minimise" : "Expand"}
    </button>
  )}

  {!connected && (
    <div style={styles.videoOverlay}>
      <span>{hostName}'s video will appear here</span>
    </div>
  )}
</div>

      {error && (
        <p className="nova-error" style={styles.error}>
          {error}
        </p>
      )}

      {notice && (
        <p className="nova-notice" style={styles.notice}>
          {notice}
        </p>
      )}

      <div className="nova-controls" style={styles.controls}>
        <button
          style={{
            ...styles.button,
            opacity: !billingLoaded || starting || connected ? 0.55 : 1,
          }}
          onClick={startSession}
          disabled={
            !billingLoaded ||
            starting ||
            connected ||
            !!sessionIdRef.current
          }
        >
          {starting ? "Connecting..." : `Start ${hostName}`}
        </button>

        <button
          style={{
            ...styles.button,
            opacity: !connected ? 0.55 : 1,
          }}
          onClick={toggleMicrophone}
          disabled={!connected}
        >
          {isMuted ? "Unmute microphone" : "Mute microphone"}
        </button>

        <button
          style={{
            ...styles.endButton,
            opacity:
              !sessionIdRef.current && !clientRef.current ? 0.55 : 1,
          }}
          onClick={stopSession}
          disabled={!sessionIdRef.current && !clientRef.current}
        >
          End session
        </button>
      </div>

      {showTopUp && (
        <button
          className="nova-topup"
          style={styles.topUpButton}
          onClick={handleTopUp}
        >
          Top up your balance
        </button>
      )}

      <p className="nova-note" style={styles.note}>
        {hostName} calls use your Cirql wallet. Paid calls are billed per second.
        Your free test call is available once per account.
      </p>

      <button
        className="nova-back"
        style={styles.backButton}
        onClick={async () => {
          await finishSession();

          if (onClose) onClose();
          else window.location.assign("/");
        }}
      >
        Back to Cirql
      </button>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#080b12",
    color: "#fff",
    padding: "28px 16px",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
    maxWidth: 900,
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 14,
  },
  title: { margin: 0, fontSize: 32 },
  subtitle: { color: "#9ca3af", margin: "6px 0 0" },
  status: { color: "#a5d8ff", fontSize: 13 },
  billingPanel: {
    position: "relative",
    zIndex: 2,
    background: "#111827",
    border: "1px solid #293449",
    borderRadius: 12,
    padding: "14px 16px",
    marginBottom: 16,
  },
  billingTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  billingHeading: {
    fontSize: 14,
    color: "#fff",
  },
  billingWallet: {
    color: "#a5d8ff",
    fontSize: 13,
    fontWeight: 700,
  },
  billingText: {
    color: "#cbd5e1",
    fontSize: 13,
    margin: "10px 0 0",
    lineHeight: 1.5,
  },
  freeText: {
    color: "#4ade80",
  },
  billingGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 12,
    marginTop: 12,
  },
  metricLabel: {
    display: "block",
    color: "#9ca3af",
    fontSize: 11,
    marginBottom: 5,
  },
  metricValue: {
    display: "block",
    fontSize: 17,
    color: "#fff",
    fontVariantNumeric: "tabular-nums",
  },
  billingFootnote: {
    color: "#9ca3af",
    fontSize: 11,
    margin: "10px 0 0",
    lineHeight: 1.4,
  },
  summaryText: {
    color: "#a5d8ff",
    fontSize: 12,
    margin: "10px 0 0",
  },
  videoPanel: {
    position: "relative",
    width: "100%",
    aspectRatio: "16 / 9",
    background: "#151a25",
    borderRadius: 16,
    overflow: "hidden",
  },
  video: {
    width: "100%",
    height: "100%",
    objectFit: "contain",
    display: "block",
  },
  videoOverlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#9ca3af",
    pointerEvents: "none",
  },
  controls: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 20,
  },
  button: {
    padding: "12px 20px",
    border: 0,
    borderRadius: 9,
    background: "#3978e8",
    color: "#fff",
    cursor: "pointer",
  },
  endButton: {
    padding: "12px 20px",
    border: 0,
    borderRadius: 9,
    background: "#a83245",
    color: "#fff",
    cursor: "pointer",
  },
  topUpButton: {
    marginTop: 16,
    padding: "12px 20px",
    border: 0,
    borderRadius: 9,
    background: "#16a34a",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  backButton: {
    marginTop: 20,
    padding: "9px 14px",
    border: "1px solid #394150",
    borderRadius: 8,
    background: "transparent",
    color: "#fff",
    cursor: "pointer",
  },
  error: {
    color: "#ff8585",
    marginTop: 14,
  },
  notice: {
    color: "#a5d8ff",
    marginTop: 14,
    lineHeight: 1.6,
  },
  note: {
    color: "#9ca3af",
    fontSize: 12,
    lineHeight: 1.6,
    marginTop: 20,
  },
};

