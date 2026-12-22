
import React from "react";

export default function ExtensionPage() {
  return (
    <main style={styles.page}>
      <div style={styles.glow} />

      <header style={styles.header}>
        <a href="/" style={styles.logo}>
          Cirql<span style={{ color: "#9b72ff" }}>_</span>
        </a>
        <span style={styles.status}>COMING SOON</span>
      </header>

      <section style={styles.hero}>
        <div style={styles.icon}>
          <span>🧩</span>
        </div>

        <div style={styles.eyebrow}>INTRODUCING</div>

        <h1 style={styles.heading}>
          Cirql Browser
          <br />
          <span style={styles.gradient}>Extension</span>
        </h1>

        <h2 style={styles.subheading}>
          Your Personalities &amp; Agents,
          <br />
          Always Within Reach.
        </h2>

        <p style={styles.description}>
          Discover and connect with Human &amp; AI Personalities and
          Agents directly from your browser. Your Cirql network,
          just a click away.
        </p>

        <div style={styles.launch}>
          <span style={styles.launchDot} />
          Launching in the next few days
        </div>

        <button type="button" disabled style={styles.button}>
          <span>Install Extension</span>
          <span style={styles.buttonStatus}>COMING SOON</span>
        </button>

        <div style={styles.browsers}>
          Chrome <span>·</span> Edge <span>·</span> Brave
        </div>
      </section>

      <footer style={styles.footer}>
        <a href="/" style={styles.footerLink}>Explore Cirql</a>
        <span>Human &amp; AI Personalities</span>
        <span>© Cirql</span>
      </footer>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#080b16",
    color: "#fff",
    fontFamily: "Inter, Arial, sans-serif",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    overflow: "hidden",
    padding: "0 24px",
  },
  glow: {
    position: "absolute",
    width: 550,
    height: 550,
    borderRadius: "50%",
    background: "rgba(111, 65, 220, 0.16)",
    filter: "blur(110px)",
    top: 100,
    left: "50%",
    transform: "translateX(-50%)",
    pointerEvents: "none",
  },
  header: {
    width: "100%",
    maxWidth: 1100,
    margin: "0 auto",
    padding: "26px 0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative",
    zIndex: 1,
  },
  logo: {
    color: "#fff",
    fontSize: 27,
    fontWeight: 850,
    letterSpacing: "-1.5px",
    textDecoration: "none",
  },
  status: {
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: "#c4a9ff",
    border: "1px solid rgba(167,139,250,.35)",
    borderRadius: 30,
    padding: "9px 13px",
    background: "rgba(139,92,246,.1)",
  },
  hero: {
    width: "100%",
    maxWidth: 700,
    margin: "auto",
    padding: "65px 0 85px",
    textAlign: "center",
    position: "relative",
    zIndex: 1,
  },
  icon: {
    width: 76,
    height: 76,
    margin: "0 auto 27px",
    display: "grid",
    placeItems: "center",
    borderRadius: 23,
    background: "linear-gradient(145deg,#29204c,#17182d)",
    border: "1px solid rgba(167,139,250,.3)",
    fontSize: 35,
    boxShadow: "0 0 45px rgba(139,92,246,.2)",
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 4,
    fontWeight: 800,
    color: "#a78bfa",
    marginBottom: 18,
  },
  heading: {
    fontSize: "clamp(42px, 8vw, 70px)",
    lineHeight: 1.03,
    letterSpacing: "-3px",
    fontWeight: 850,
    margin: "0 0 27px",
  },
  gradient: {
    background: "linear-gradient(90deg,#a78bfa,#60a5fa)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  subheading: {
    fontSize: "clamp(20px, 4vw, 27px)",
    lineHeight: 1.35,
    fontWeight: 700,
    margin: "0 0 18px",
  },
  description: {
    maxWidth: 540,
    margin: "0 auto",
    color: "#a6afc1",
    fontSize: 16,
    lineHeight: 1.8,
  },
  launch: {
    display: "inline-flex",
    alignItems: "center",
    gap: 9,
    margin: "32px 0 22px",
    padding: "11px 17px",
    borderRadius: 30,
    background: "rgba(34,197,94,.09)",
    border: "1px solid rgba(34,197,94,.25)",
    color: "#86efac",
    fontSize: 13,
    fontWeight: 700,
  },
  launchDot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    background: "#4ade80",
  },
  button: {
    width: "100%",
    maxWidth: 330,
    minHeight: 58,
    margin: "0 auto",
    borderRadius: 15,
    padding: "10px 17px",
    background: "linear-gradient(110deg,#7042d8,#4f46e5)",
    color: "#fff",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    cursor: "not-allowed",
    opacity: 1,
    boxShadow: "0 8px 35px rgba(99,70,220,.25)",
  },
  buttonStatus: {
    fontSize: 9,
    letterSpacing: 1.5,
    fontWeight: 800,
    color: "#ddd6fe",
  },
  browsers: {
    marginTop: 17,
    fontSize: 12,
    color: "#778197",
    display: "flex",
    justifyContent: "center",
    gap: 12,
  },
  footer: {
    width: "100%",
    maxWidth: 1100,
    margin: "0 auto",
    padding: "22px 0",
    borderTop: "1px solid rgba(148,163,184,.13)",
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    color: "#68748a",
    fontSize: 11,
    position: "relative",
    zIndex: 1,
  },
  footerLink: {
    color: "#b9a2ff",
    textDecoration: "none",
  },
};
