import { initials } from "../../lib/format.js";

// Neutral tints only: avatar colour must never be mistaken for a risk signal.
const TINTS = [
  "bg-[#e6eef0] text-[#2f4e57]",
  "bg-[#ebe9f2] text-[#48405f]",
  "bg-[#eef0e8] text-[#4a5236]",
  "bg-[#f0ebe6] text-[#5c4636]",
  "bg-[#e7ecf3] text-[#3a4a63]",
];

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, size = "md" }) {
  const dims = size === "sm" ? "size-8 text-[11.5px]" : "size-9 text-[12.5px]";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${dims} ${TINTS[hash(name) % TINTS.length]}`}
    >
      {initials(name)}
    </span>
  );
}
