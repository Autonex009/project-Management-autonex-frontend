/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart2, Bookmark, BookOpen, Check, ChevronLeft, ChevronRight, Eraser, FileText, Layers, Mail, MessageSquare, Monitor, Send, Table2, Users2, X,
} from "lucide-react";
import Button from "../ui/Button";
import { ExamBanner, ExamHeader } from "./ExamParts";
import { plural } from "./trainingStyles";

/**
 * The exam room for multiple choice tests, shared by the real test
 * (CandidateExamPage) and the admin's "Preview as candidate"
 * (ProctoredTestRoomModal), so the two always look the same.
 *
 * Answers and the clock belong to the parent. This component only knows which
 * question is open, which were seen and which are marked.
 */

/**
 * Groups questions into sections (one per MCQ group). `sectionOrder` pins the order sections are
 * shown in (the blueprint order); without it they follow first appearance.
 */
export function groupIntoSections(questions, sectionOrder) {
  const bySection = new Map();
  (sectionOrder || []).forEach((name) => bySection.set(name, []));
  (questions || []).forEach((q) => {
    const name = q.category_name || "Questions";
    if (!bySection.has(name)) bySection.set(name, []);
    bySection.get(name).push(q);
  });
  const sections = [];
  const ordered = [];
  bySection.forEach((qs, name) => {
    if (qs.length === 0) return;
    sections.push({ name, start: ordered.length, count: qs.length });
    qs.forEach((q, i) => ordered.push({ ...q, _section: name, _number: i + 1 }));
  });
  return { sections, ordered };
}

// [words in the group's name, icon]
const SECTION_ICONS = [
  [/excel|chart|analy/i, BarChart2],
  [/sheet|table/i, Table2],
  [/doc|slide|presentation/i, Monitor],
  [/mail|calendar/i, Mail],
  [/slack|chat|message/i, MessageSquare],
  [/english|writing|grammar|language|reading/i, BookOpen],
  [/productiv|data/i, Layers],
  [/role|team|lead|manager/i, Users2],
];
const sectionIcon = (name) => SECTION_ICONS.find(([words]) => words.test(name))?.[1] || FileText;

/** "Gmail & Google Calendar" -> "Gmail & Calendar", "English & Professional Writing" -> "English". */
const tabName = (name) => {
  const short = name.split(":")[0].trim();
  if (!short.includes(" & ")) return short;
  const plain = short.replace(/\bGoogle /g, "");
  return plain.length <= 18 ? plain : plain.split(" & ")[0];
};

const isCode = (text) => /^\s*=/.test(String(text));

const CELL = {
  answered: "border-[#0B7D62] bg-[#0B7D62] text-white",
  marked: "border-brand bg-brand text-white",
  skipped: "border-[#C98A12] bg-[#FFF3DC] text-[#6B4100]",
  fresh: "border-line bg-white text-ink hover:bg-surface-head",
};
const LEGEND = [
  { key: "answered", label: "Answered", icon: Check },
  { key: "skipped", label: "Not answered" },
  { key: "marked", label: "Marked", icon: Bookmark },
  { key: "fresh", label: "Not visited" },
];

const KEYCAP = "grid h-[22px] min-w-[22px] place-items-center rounded-md border border-b-2 border-line bg-white px-1 font-mono text-[11px] font-bold text-ink";
const COLUMN = "mx-auto w-full max-w-[752px]";

/** Scrolls only the box itself, never the page. */
const keepInView = (box, item) => {
  if (!box || !item) return;
  const b = box.getBoundingClientRect();
  const i = item.getBoundingClientRect();
  if (i.left < b.left || i.right > b.right) box.scrollBy({ left: i.left - b.left - (b.width - i.width) / 2, behavior: "smooth" });
  if (i.top < b.top || i.bottom > b.bottom) box.scrollBy({ top: i.top - b.top - (b.height - i.height) / 2, behavior: "smooth" });
};

export default function ExamRoom({
  title,
  badge,
  details,
  chips = [],
  questions,
  sectionOrder,
  answers,
  onSelect,
  onClear,
  activeIndex,
  onActiveIndexChange,
  onSaveAndNext,
  secondsLeft,
  onSubmit,
  submitting = false,
  banner = "",
  bannerTone = "warn",
  rail = null,
  onExit,
}) {
  // Key on the order's content: callers often pass a fresh array each render
  const orderKey = (sectionOrder || []).join("\u0001");
  const { sections, ordered } = useMemo(
    () => groupIntoSections(questions, orderKey ? orderKey.split("\u0001") : undefined),
    [questions, orderKey],
  );
  const total = ordered.length;
  const index = Math.min(Math.max(0, activeIndex || 0), Math.max(0, total - 1));
  const current = ordered[index];

  const [marked, setMarked] = useState(() => new Set());
  const [visited, setVisited] = useState(() => new Set());
  const tabsRef = useRef(null);
  const paletteRef = useRef(null);

  useEffect(() => {
    if (!current) return;
    setVisited((prev) => (prev.has(current.question_id) ? prev : new Set(prev).add(current.question_id)));
    [tabsRef.current, paletteRef.current].forEach((box) => keepInView(box, box?.querySelector("[aria-current]")));
  }, [current]);

  // Arrow keys change the question, A to D (or 1 to 4) pick an answer
  useEffect(() => {
    const onKey = (e) => {
      if (["TEXTAREA", "INPUT"].includes(e.target?.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") onActiveIndexChange(Math.min(total - 1, index + 1));
      if (e.key === "ArrowLeft") onActiveIndexChange(Math.max(0, index - 1));
      const pos = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase().charCodeAt(0) - 65 : /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
      const q = ordered[index];
      if (q && pos >= 0 && pos < (q.options || []).length) onSelect(q.question_id, pos);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, total, ordered, onSelect, onActiveIndexChange]);

  if (!current) return null;

  const isAnswered = (q) => answers?.[q.question_id] !== undefined;
  const stateOf = (q) =>
    marked.has(q.question_id) ? "marked" : isAnswered(q) ? "answered" : visited.has(q.question_id) ? "skipped" : "fresh";

  const done = ordered.filter(isAnswered).length;
  // An answered question that is also marked counts as both.
  const counts = {
    answered: done,
    marked: marked.size,
    skipped: ordered.filter((q) => stateOf(q) === "skipped").length,
    fresh: ordered.filter((q) => stateOf(q) === "fresh").length,
  };
  const questionsOf = (s) => ordered.slice(s.start, s.start + s.count);
  const doneIn = (s) => questionsOf(s).filter(isAnswered).length;

  const section = sections.find((s) => s.name === current._section) || sections[0];
  const options = current.options || [];
  const isLast = index === total - 1;
  const isMarked = marked.has(current.question_id);
  const go = (i) => onActiveIndexChange(Math.min(Math.max(0, i), total - 1));

  const saveAndNext = () => {
    onSaveAndNext?.();
    if (isLast) onSubmit?.();
    else go(index + 1);
  };
  const mark = () => {
    const next = new Set(marked);
    if (isMarked) next.delete(current.question_id);
    else next.add(current.question_id);
    setMarked(next);
    if (isMarked) return;
    onSaveAndNext?.();
    if (!isLast) go(index + 1);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F9] text-ink lg:h-[100dvh] lg:overflow-hidden">
      <ExamHeader
        title={title}
        badge={badge}
        details={[details, `${plural(total, "question")} in ${plural(sections.length, "section")}`].filter(Boolean).join(", ")}
        chips={chips}
        progress={{ done, total }}
        secondsLeft={secondsLeft}
      >
        {onExit && (
          <Button variant="outline" className="!min-h-[37px]" onClick={onExit}>
            <X className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            Exit preview
          </Button>
        )}
      </ExamHeader>
      <ExamBanner tone={bannerTone}>{banner}</ExamBanner>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {sections.length > 1 && (
            <nav ref={tabsRef} aria-label="Sections" className="flex shrink-0 overflow-x-auto border-b border-line bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map((s) => {
                const active = s.name === section.name;
                const answered = doneIn(s);
                const full = answered === s.count;
                const Icon = sectionIcon(s.name);
                return (
                  <button
                    key={s.name}
                    type="button"
                    title={s.name}
                    aria-current={active ? "true" : undefined}
                    onClick={() => go(s.start)}
                    className={`relative h-16 min-w-[122px] flex-1 cursor-pointer border-r border-line px-[11px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 ${
                      active ? "bg-[#F3F5FF] text-brand-dark" : "text-ink hover:bg-surface"
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold">
                      <Icon className="h-[13px] w-[13px] shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span className="truncate">{tabName(s.name)}</span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-[7px] text-[11.5px] text-muted">
                      <span className="h-1 flex-1 overflow-hidden rounded bg-surface-track">
                        <span className={`block h-full rounded transition-[width] duration-300 ${full ? "bg-[#0B7D62]" : "bg-brand"}`} style={{ width: `${(answered / s.count) * 100}%` }} />
                      </span>
                      <span className={full ? "font-semibold text-emerald-800" : ""}>
                        {answered}/{s.count}
                      </span>
                    </span>
                    {active && <i className="absolute inset-x-0 bottom-0 h-[2.5px] bg-brand" />}
                  </button>
                );
              })}
            </nav>
          )}

          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 [scrollbar-width:thin]">
            <div className="flex min-h-full flex-col justify-center">
              <div key={current.question_id} className={`${COLUMN} animate-fade-in rounded-3xl border border-line bg-white p-5 sm:p-[29px]`}>
                <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
                  <p className="min-w-0">
                    <b className="mr-2 font-semibold text-brand-dark">{section.name}</b>
                    Question {current._number} of {section.count}
                  </p>
                  <span className="shrink-0">{plural(Number(current.marks || 1), "mark")}</span>
                </div>
                <h2 className="mb-[19px] mt-3 whitespace-pre-wrap text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] sm:text-[22px]">{current.question}</h2>
                <div className="space-y-2.5" role="radiogroup" aria-label="Answers">
                  {options.map((text, i) => {
                    const selected = answers?.[current.question_id] === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onSelect(current.question_id, i)}
                        className={`flex min-h-[54px] w-full cursor-pointer items-center gap-[14px] rounded-control border-[1.7px] px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/25 ${
                          selected ? "border-brand bg-[#F3F5FF]" : "border-line bg-white hover:border-brand-line hover:bg-surface"
                        }`}
                      >
                        <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-lg text-[14px] font-bold ${selected ? "bg-brand text-white" : "bg-surface-track text-ink"}`}>
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span className={`min-w-0 break-words leading-normal ${isCode(text) ? "font-mono text-[14px]" : "text-[14.5px]"}`}>{text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={`${COLUMN} mt-4 hidden items-center justify-center gap-5 text-[12.5px] text-muted lg:flex`}>
                <span className="flex items-center gap-[7px]">
                  <kbd className={KEYCAP}>A</kbd> to <kbd className={KEYCAP}>{String.fromCharCode(64 + Math.max(2, options.length))}</kbd> choose an answer
                </span>
                <span className="flex items-center gap-[7px]">
                  <kbd className={KEYCAP} aria-label="Left arrow">
                    <ChevronLeft className="h-3 w-3" strokeWidth={2.4} />
                  </kbd>
                  <kbd className={KEYCAP} aria-label="Right arrow">
                    <ChevronRight className="h-3 w-3" strokeWidth={2.4} />
                  </kbd>
                  change question
                </span>
              </p>
            </div>
          </main>

          <div className="shrink-0 border-t border-line bg-white px-4 py-3">
            <div className={`${COLUMN} flex flex-wrap items-center justify-between gap-2`}>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  className="!min-h-10 !border-brand-line !bg-brand-soft !text-[13.5px] !text-brand-dark hover:!bg-[#DFE3FD]"
                  title={isMarked ? undefined : "Mark it to come back later, and go to the next question"}
                  onClick={mark}
                >
                  <Bookmark className="h-[14px] w-[14px]" fill={isMarked ? "currentColor" : "none"} strokeWidth={2} aria-hidden="true" />
                  {isMarked ? "Remove mark" : "Mark and next"}
                </Button>
                <Button variant="ghost" className="!min-h-10 !text-[13.5px]" disabled={!isAnswered(current)} onClick={() => onClear(current.question_id)}>
                  <Eraser className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                  Clear answer
                </Button>
              </div>
              <div className="flex flex-1 justify-end gap-2">
                <Button variant="outline" className="!min-h-10 !text-[13.5px]" disabled={index === 0} onClick={() => go(index - 1)}>
                  <ChevronLeft className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                  Previous
                </Button>
                <Button className="!min-h-10 !px-[19px] !text-[14px]" disabled={submitting} onClick={saveAndNext}>
                  {isLast ? "Save and submit" : "Save and next"}
                  {!isLast && <ChevronRight className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <aside className="flex min-h-0 shrink-0 flex-col border-t border-line bg-white lg:w-[305px] lg:border-l lg:border-t-0">
          <div ref={paletteRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-[19px] py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {rail && <div className="border-b border-line pb-[11px]">{rail}</div>}
            <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 border-b border-line pb-[11px]">
              {LEGEND.map(({ key, label, icon: Icon }) => (
                <li key={key} className="flex items-center gap-[7px] text-[12.5px] text-muted">
                  <span className={`grid h-[19px] w-[19px] shrink-0 place-items-center rounded-md border-[1.7px] ${CELL[key]}`}>
                    {Icon && <Icon className="h-[10px] w-[10px]" strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className="whitespace-nowrap">{label}</span>
                  <b className="ml-auto text-[13.5px] text-ink">{counts[key]}</b>
                </li>
              ))}
            </ul>
            {sections.map((s) => (
              <section key={s.name}>
                <h3 className={`mb-1 flex justify-between gap-2 text-[12px] ${s.name === section.name ? "font-bold text-ink" : "text-ink-soft"}`}>
                  <span className="truncate" title={s.name}>
                    {s.name}
                  </span>
                  <span className="shrink-0">
                    {doneIn(s)}/{s.count}
                  </span>
                </h3>
                <div className="grid grid-cols-8 gap-[5px]">
                  {questionsOf(s).map((q, i) => {
                    const state = stateOf(q);
                    const open = s.start + i === index;
                    return (
                      <button
                        key={q.question_id}
                        type="button"
                        aria-label={`${s.name}, question ${q._number}, ${LEGEND.find((l) => l.key === state).label.toLowerCase()}`}
                        aria-current={open ? "true" : undefined}
                        onClick={() => go(s.start + i)}
                        className={`relative h-[29px] cursor-pointer rounded-lg border-[1.7px] text-[12.5px] font-semibold transition-colors ${CELL[state]} ${
                          open ? "shadow-[0_0_0_2.5px_#8F9AF5]" : ""
                        }`}
                      >
                        {q._number}
                        {state === "marked" && isAnswered(q) && (
                          <i title="Answered" className="absolute -right-[4px] -top-[4px] h-[9px] w-[9px] rounded-full border-[1.5px] border-white bg-[#12A07F]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <div className="shrink-0 px-[19px] pb-4 pt-2">
            <Button variant="success" className="!min-h-10 w-full !text-[14px]" disabled={submitting} onClick={onSubmit}>
              <Send className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Submit test
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
