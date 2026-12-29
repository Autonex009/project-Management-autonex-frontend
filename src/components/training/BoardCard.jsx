/* eslint-disable react/prop-types */
// The pieces shared by the Assessments and Clusters cards.
import IconTile from "../ui/IconTile";
import { toneOf } from "../ui/tones";

/** Top row of a card: tile, title with pills, one line of text, buttons. */
export function CardHeader({ icon, title, badges, children, actions }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-[15px]">
      <IconTile icon={icon} className="!h-[38px] !w-[38px]" />
      <div className="min-w-0 flex-[1_1_300px] leading-[1.45]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15.2px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
          {badges}
        </div>
        <p className="text-[12px] text-muted">{children}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">{actions}</div>
    </div>
  );
}

export const SectionTitle = ({ children, aside }) => (
  <div className="flex min-h-[22px] items-center justify-between gap-1.5">
    <h3 className="text-[12.8px] font-semibold text-ink">{children}</h3>
    <span className="text-[11.2px] text-muted">{aside}</span>
  </div>
);

/** One bar split by result. Parts: [{ label, value, tone }]. */
export function StackBar({ parts, className = "h-[13px]" }) {
  const shown = parts.filter((p) => p.value > 0);
  return (
    <div
      role="img"
      aria-label={parts.map((p) => `${p.value} ${p.label.toLowerCase()}`).join(", ")}
      className={`flex gap-0.5 overflow-hidden ${className}`}
    >
      {shown.length === 0 && <div className="flex-1 rounded bg-surface-track" />}
      {shown.map((p) => (
        <div
          key={p.label}
          className="min-w-[6px] origin-left animate-grow-x rounded"
          style={{ flex: `${p.value} 1 0`, background: toneOf(p.tone).hex }}
        />
      ))}
    </div>
  );
}
