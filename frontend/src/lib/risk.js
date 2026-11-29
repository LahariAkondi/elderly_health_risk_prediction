import { ShieldCheck, ShieldAlert, TriangleAlert } from "lucide-react";

/**
 * Risk category metadata. Colour is never the only signal: every category has an
 * icon and a text label. Hex values mirror the validated tokens in styles/index.css
 * (Recharts needs raw colours).
 */
export const RISK_ORDER = ["low", "moderate", "high"];

export const RISK = {
  low: {
    key: "low",
    label: "Low",
    long: "Low risk",
    icon: ShieldCheck,
    color: "#3a7bc8",
    badge: "bg-risk-low-soft text-risk-low-ink ring-risk-low/25",
    dot: "bg-risk-low",
    rank: 0,
  },
  moderate: {
    key: "moderate",
    label: "Moderate",
    long: "Moderate risk",
    icon: ShieldAlert,
    color: "#c98500",
    badge: "bg-risk-moderate-soft text-risk-moderate-ink ring-risk-moderate/30",
    dot: "bg-risk-moderate",
    rank: 1,
  },
  high: {
    key: "high",
    label: "High",
    long: "High risk",
    icon: TriangleAlert,
    color: "#c2413a",
    badge: "bg-risk-high-soft text-risk-high-ink ring-risk-high/25",
    dot: "bg-risk-high",
    rank: 2,
  },
};

/** Single-series chart colour (brand teal). Deliberately not a risk colour. */
export const SERIES_NEUTRAL = "#0e5e5a";
