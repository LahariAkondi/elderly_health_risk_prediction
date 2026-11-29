const DAY = 24 * 60 * 60 * 1000;

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const weekdayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

export const formatDate = (iso) => dateFmt.format(new Date(iso));
export const formatShortDate = (iso) => shortDateFmt.format(new Date(iso));
export const formatTime = (iso) => timeFmt.format(new Date(iso));
export const formatLongToday = (d = new Date()) => weekdayFmt.format(d);

export function daysSince(iso, now = new Date()) {
  const a = new Date(iso);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  a.setHours(0, 0, 0, 0);
  return Math.round((start - a) / DAY);
}

export function relativeDay(iso, now = new Date()) {
  const d = daysSince(iso, now);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} wk ago`;
  return formatShortDate(iso);
}

export function initials(name) {
  const parts = name.replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
