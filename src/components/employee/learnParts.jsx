/* eslint-disable react/prop-types, react-refresh/only-export-components */
// Pieces shared by Onboarding, My Assessments and the lesson page. Sizes are the design's x 0.8.
import { Glyph, Pill, SOLID } from "./dashParts";

export function LearnCard({ className = "", delay = 0.16, children }) {
  return (
    <article
      style={{ animationDelay: `${delay}s` }}
      className={`min-w-0 animate-rise overflow-hidden rounded-[13px] border border-line bg-white text-ink ${className}`}
    >
      {children}
    </article>
  );
}

export function SolidTile({ icon, tone, size = 33.6, glyph = 16.8 }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[9px] text-white ${SOLID[tone]}`}
      style={{ width: size, height: size }}
    >
      <Glyph name={icon} size={glyph} />
    </span>
  );
}

/** Title row of a card, with a line under it. */
export function LearnHead({ icon, tone, title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center gap-[10.4px] border-b border-line px-[14px] py-[14.4px] sm:px-[19.2px]">
      <SolidTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-[1_1_150px] leading-[1.4]">
        <h2 className="text-[14.4px] font-semibold tracking-[-.02em]">{title}</h2>
        {subtitle && <p className="text-[12px] text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

const BUTTON = {
  primary: "border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark",
  plain: "border-line bg-white text-ink hover:bg-surface-head",
};

export function LearnButton({ kind = "primary", icon, trailing, className = "", children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-[35.2px] shrink-0 items-center justify-center gap-[6.4px] whitespace-nowrap rounded-control border px-[14.4px] text-[12px] font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:border-line disabled:bg-[#F1F2F6] disabled:text-[#5D657F] disabled:active:scale-100 ${BUTTON[kind]} ${className}`}
      {...props}
    >
      {icon && <Glyph name={icon} size={13.6} />}
      {children}
      {trailing && <Glyph name={trailing} size={12} />}
    </button>
  );
}

const ACTION = {
  start: ["Start", "play"],
  retake: ["Retake", "retry"],
  resume: ["Resume", "play"],
};

/** Start, Retake or Resume; or a locked button that says why the test cannot be taken. */
export function TestButton({ state, title, onClick }) {
  if (state.blocked) {
    return (
      <LearnButton icon="lock" disabled>
        {state.blocked}
      </LearnButton>
    );
  }
  if (!state.action) return null;
  const [label, icon] = ACTION[state.action];
  return (
    <LearnButton icon={icon} onClick={onClick} aria-label={`${label}, ${title}`}>
      {label}
    </LearnButton>
  );
}

export const OverduePill = () => (
  <Pill tone="red" icon="clock">
    Overdue
  </Pill>
);

export function ResultPill({ passed, failLabel = "Not passed" }) {
  return passed ? (
    <Pill tone="green" icon="check">
      Passed
    </Pill>
  ) : (
    <Pill tone="red" icon="x">
      {failLabel}
    </Pill>
  );
}

/** One block per item, the first `done` of them filled. */
export function Blocks({ done, total }) {
  return (
    <div aria-hidden="true" className="flex flex-1 gap-[3.2px]">
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          style={{ animationDelay: `${0.25 + i * 0.03}s` }}
          className={`h-[9.6px] min-w-0 flex-1 origin-left animate-grow-x rounded-[3px] ${i < done ? "bg-[#0B7D62]" : "bg-[#E6E9F2]"}`}
        />
      ))}
    </div>
  );
}

/** Numbered circle on a path: done, current or locked. */
export function StepDot({ state, number, size = 32 }) {
  const look = {
    done: "bg-[#0B7D62] text-white",
    current: "border-[2.4px] border-brand bg-white text-brand-dark",
    locked: "border border-line bg-[#F1F2F6] text-[#5D657F]",
  }[state];
  return (
    <span
      className={`relative grid shrink-0 place-items-center rounded-full font-bold ${look}`}
      style={{ width: size, height: size, fontSize: size * 0.425 }}
    >
      {state === "done" ? (
        <Glyph name="check" size={size / 2} />
      ) : state === "locked" ? (
        <Glyph name="lock" size={size * 0.425} />
      ) : (
        number
      )}
    </span>
  );
}
