import React, { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

export default function TopicSearchBar({
  value,
  onChange,
  filter = "all",
  onFilterChange,
  hostType = "all",
  onHostTypeChange,
  showHostType = false,
  darkGlass = false,
}) {
  const [open, setOpen] = useState(false);

  const filters = [
    { id: "all", label: "All" },
    { id: "ai_hosts", label: "AI Hosts" },
    { id: "social", label: "Social" },
    { id: "professionals", label: "Professionals" },
    { id: "consulting", label: "Consult" },
    { id: "opportunities", label: "Opportunities" },
    { id: "collaboration", label: "Collaboration" },
    { id: "languages", label: "Languages" },
    { id: "support", label: "Support" },
    { id: "podcasting", label: "Podcasting" },
    { id: "promotion", label: "Promotion" },
    { id: "freelancers", label: "Freelancers" },
  ];

  const buttonStyle = (active) => ({
    height: 28,
    padding: "0 8px",
    border: "none",
    borderRadius: 7,
    background: active
      ? "rgba(124,58,237,.55)"
      : "transparent",
    color: "#fff",
    fontSize: 11,
    fontWeight: active ? 700 : 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <div style={{ position: "relative" }}>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search topics..."
          style={{
            width: "100%",
            height: 42,
            padding: "0 50px 0 14px",
            borderRadius: 12,
            border: darkGlass ? "1px solid rgba(203,213,225,.30)" : "1px solid rgba(148,163,184,.25)",
            background: darkGlass ? "rgba(5,10,20,.82)" : "rgba(255,255,255,.06)",
            backdropFilter: darkGlass ? "blur(18px)" : undefined,
            WebkitBackdropFilter: darkGlass ? "blur(18px)" : undefined,
            boxShadow: darkGlass ? "0 12px 28px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.06)" : undefined,
            color: "inherit",
            outline: "none",
            boxSizing: "border-box",
          }}
        />

        {showHostType && (
          <div
            style={{
              position: "absolute",
              right: 44,
              top: 7,
              height: 28,
              display: "flex",
              alignItems: "center",
              gap: 1,
              padding: 2,
              borderRadius: 9,
              background: "rgba(255,255,255,.09)",
              border: "1px solid rgba(255,255,255,.13)",
            }}
          >
            {[
              { id: "all", label: "All" },
              { id: "people", label: "People" },
              { id: "ai", label: "AI Hosts" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onHostTypeChange?.(item.id)}
                style={buttonStyle(hostType === item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{
            position: "absolute",
            right: 6,
            top: 5,
            width: 32,
            height: 32,
            borderRadius: 8,
            border: darkGlass ? "1px solid rgba(255,255,255,.22)" : "1px solid rgba(255,255,255,.12)",
            background: darkGlass ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.07)",
            backdropFilter: darkGlass ? "blur(12px)" : undefined,
            color: "inherit",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <SlidersHorizontal size={16} />
        </button>
      </div>

      {open && (
        <div
          style={{
            position: "absolute",
            top: 48,
            right: 0,
            width: 180,
            background: darkGlass ? "rgba(5,10,20,.96)" : "#111827",
            backdropFilter: darkGlass ? "blur(20px)" : undefined,
            WebkitBackdropFilter: darkGlass ? "blur(20px)" : undefined,
            borderRadius: 12,
            padding: 8,
            border: "1px solid rgba(255,255,255,.1)",
            zIndex: 9999,
            boxShadow: "0 12px 30px rgba(0,0,0,.3)",
          }}
        >
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                onFilterChange?.(f.id);
                setOpen(false);
              }}
              style={{
                width: "100%",
                padding: "9px 10px",
                textAlign: "left",
                background: filter === f.id ? "rgba(124,58,237,.3)" : "transparent",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}





