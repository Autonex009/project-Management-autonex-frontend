import { differenceInCalendarDays, format } from "date-fns";

// Shared class strings for the Training and Development screens.
const segmentItem = (active) =>
  `inline-flex h-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-[11px] text-[12.5px] font-semibold transition-colors ${
    active ? "bg-white text-ink" : "text-muted hover:text-ink"
  }`;

export const ui = {
  // Surfaces
  panel: "rounded-2xl border border-line bg-white",
  inset: "rounded-[10px] border border-line bg-surface",
  divider: "divide-y divide-line-faint",

  // Text roles
  title: "text-[13.5px] font-semibold leading-snug text-ink",
  heading: "text-[14px] font-semibold text-ink",
  body: "text-[13px] leading-relaxed text-ink-soft",
  muted: "text-[12.5px] text-muted",
  meta: "text-[11.5px] tabular-nums text-muted",

  // Forms
  label: "field-label mb-1.5",
  hint: "mt-1.5 text-[11.5px] text-muted",
  input: "input",
  textarea: "input",

  // Extras on the shared Button
  btnQuiet: "",
  btnPrimary: "",

  // Small tags
  tag: "inline-flex items-center rounded-md border border-line bg-surface-sunken px-1.5 py-px text-[11px] font-semibold text-ink",
  tagWarn: "inline-flex items-center rounded-md border border-amber-200 bg-amber-100 px-1.5 py-px text-[11px] font-semibold text-[#6B4100]",

  // Segmented control
  segment: "seg inline-flex max-w-full flex-wrap items-center bg-surface-track",
  segmentItem,
  segmentCount: (active) => `font-bold ${active ? "text-brand-dark" : ""}`,
};

/** A deadline as "10 Dec 2026", in the viewer's own time zone. */
export const deadlineDay = (deadline) => format(new Date(deadline), "d MMM yyyy");

/** "19 days late", "Due today" or "3 days left". */
export const dueText = (deadline) => {
  const days = differenceInCalendarDays(new Date(deadline), new Date());
  if (days === 0) return "Due today";
  const n = Math.abs(days);
  return `${n} ${n === 1 ? "day" : "days"} ${days < 0 ? "late" : "left"}`;
};

/** "Pre-Test (General Skills & Competencies)" -> "Pre-Test". */
export const shortName = (name) => String(name || "").replace(/\s*\([^()]*\)\s*$/, "") || String(name || "");

// One small dot per real backend test_type, so the list can be scanned by type.
export const TEST_TYPES = [
  { value: "mcq", label: "MCQ", dot: "bg-indigo-500" },
  { value: "typing", label: "Typing", dot: "bg-teal-500" },
];
export const testTypeMeta = (type) => {
  const norm = String(type || "mcq").toLowerCase();
  return (
    TEST_TYPES.find((t) => t.value === norm) || {
      value: norm,
      label: norm.toUpperCase(),
      dot: "bg-slate-400",
    }
  );
};

// Dynamic smart cluster scope options matching app/schemas/cluster.py & app/services/cluster_service.py
export const CLUSTER_SCOPES = [
  { value: "custom", label: "Manual roster (custom)", hint: "Pick members" },
  { value: "everyone", label: "Everyone", hint: "All active staff" },
  { value: "full_time", label: "Full-time staff", hint: "Full-time" },
  { value: "annotators_reviewers", label: "Annotators & reviewers", hint: "Annotator / Reviewer / QA" },
  { value: "developers", label: "Developers", hint: "Developer" },
  { value: "project_managers", label: "Program managers", hint: "Program Manager" },
  { value: "team_leads", label: "Team leads", hint: "Team Lead" },
  { value: "new_joiners", label: "New joiners", hint: "Joined >= cut-off" },
];
// What a cohort may be used for. Mirrors clusters.purpose on the backend.
export const CLUSTER_PURPOSES = [
  { value: "training", label: "Training", hint: "Courses only" },
  { value: "assessment", label: "Assessments", hint: "Tests only" },
  { value: "both", label: "Both", hint: "Courses and tests" },
];
// section is "training" or "assessment"; legacy rows without a purpose behave as "both".
export const clusterUsableIn = (cluster, section) => {
  const purpose = cluster?.purpose || "both";
  return purpose === "both" || purpose === section;
};

export const AUTO_CLUSTER_SCOPES = CLUSTER_SCOPES.filter((s) => s.value !== "custom");
export const clusterScopeLabel = (scope) =>
  CLUSTER_SCOPES.find((s) => s.value === scope)?.label || scope || "Manual roster";
export const getClusterScopes = (cluster) => {
  if (!cluster?.is_dynamic) return [];
  if (Array.isArray(cluster.dynamic_scopes) && cluster.dynamic_scopes.length > 0) {
    return cluster.dynamic_scopes.filter((s) => s && s !== "custom");
  }
  return cluster.dynamic_scope && cluster.dynamic_scope !== "custom" ? [cluster.dynamic_scope] : [];
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const rateTone = (rate) => {
  if (rate === null || rate === undefined) return "text-muted";
  const n = Number(rate);
  if (Number.isNaN(n)) return "text-muted";
  if (n >= 70) return "text-emerald-700";
  if (n >= 40) return "text-amber-700";
  return "text-red-600";
};
