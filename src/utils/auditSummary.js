import { formatDisplayName } from "./displayName";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = (month, day) => `${Number(day)} ${MONTHS[Number(month) - 1]}`;
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const spell = (_, y1, m1, d1, y2, m2, d2) => {
  if (!y2 || (y1 === y2 && m1 === m2 && d1 === d2)) return dayMonth(m1, d1);
  return m1 === m2 && y1 === y2 ? `${Number(d1)} to ${dayMonth(m2, d2)}` : `${dayMonth(m1, d1)} to ${dayMonth(m2, d2)}`;
};

/**
 * The log's own sentence, split so the table can colour the first word:
 * "Approved Paid Leave leave for Asha Rao (2026-12-30 → 2026-12-31)"
 *   -> { verb: "Approved", rest: "paid leave, 30 to 31 Dec" }
 * The person's name is left out because the Record column shows it.
 */
export function auditSummary(summary, subjectName) {
  let text = String(summary || "").trim();
  if (!text) return { verb: "Updated", rest: "settings" };

  const names = [subjectName, formatDisplayName(subjectName)].filter((n) => typeof n === "string" && n.trim());
  names.forEach((name) => {
    const person = literal(name.trim());
    text = text
      .replace(new RegExp(`\\s+for\\s+${person}(?=$|[\\s,.:(])`, "gi"), "")
      .replace(new RegExp(`^Updated\\s+${person}\\s+—\\s+`, "i"), "Updated ");
  });

  text = text
    .replace(/leave\s+leave/gi, "leave")
    .replace(/ (Casual \/ Sick|Paid|Casual|Sick|Unpaid|Floater) leave\b/gi, (name) => name.toLowerCase())
    .replace(/,?\s+(?:—\s+(?:back|reset) to pending.*|was \w+)$/i, "")
    .replace(/(\d{4})-(\d{2})-(\d{2})(?:\s*(?:→|->|to)\s*(\d{4})-(\d{2})-(\d{2}))?/g, spell)
    .replace(/^(Deleted|Edited) WFH request/, "$1 a WFH request")
    .replace(/\bWFH( request| approval)? \(([^()]+)\)/g, "WFH$1 for $2")
    .replace(/\s+\(([^()]*\d [A-Z][a-z]{2})\)$/, ", $1")
    .trim();

  const [, verb, rest] = text.match(/^(Bulk \S+|\S+)\s*([\s\S]*)$/);
  return { verb, rest };
}

const TONES = [
  [/^(approved|restored|awarded|granted|resolved|finalized|saved|promoted|confirmed)$/, "green"],
  [/^(applied|added|assigned|created|uploaded|submitted|referred|pushed)$/, "blue"],
  [/^(deleted|removed|rejected|archived|deactivated|revoked|discarded|bulk removed)$/, "red"],
  [/^(reopened|undid|reset|reverted|extended)$/, "amber"],
];

/** Colour role of the first word: "Approved" is green, "Deleted" is red. */
export const auditTone = (verb) => TONES.find(([words]) => words.test(String(verb).toLowerCase()))?.[1] || "brand";
