/* eslint-disable react/prop-types */
import { useState } from "react";
import { Glyph, SOLID } from "../employee/dashParts";

/** White card with a coloured icon and title. `aside` sits next to the title. */
export function ProfileCard({ icon, tone, title, aside, action, className = "", delay, children }) {
  return (
    <article
      className={`flex min-w-0 animate-rise flex-col gap-2.5 rounded-2xl border border-line bg-white px-4 pb-3.5 pt-3 text-ink sm:px-[18px] ${className}`}
      style={{ animationDelay: delay }}
    >
      <header className="flex flex-wrap items-center gap-x-[14.4px] gap-y-[9.6px]">
        <span className="flex items-center gap-[10.4px]">
          <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-white ${SOLID[tone]}`}>
            <Glyph name={icon} size={16.8} />
          </span>
          <h2 className="text-[14.4px] font-semibold tracking-[-.02em]">{title}</h2>
        </span>
        {aside && <div className="flex flex-1 items-center gap-[9.6px] text-[12px]">{aside}</div>}
        {action}
      </header>
      {children}
    </article>
  );
}

/** steps: [{ key, icon, value, label, colour }] */
export function JourneyCard({ steps }) {
  return (
    <ProfileCard icon="flag" tone="green" title="My journey" delay="0.16s">
      <ol className="grid grid-cols-2 gap-y-[17.6px] sm:flex">
        {steps.map((s, i) => (
          <li key={s.key} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <i aria-hidden="true" className={`absolute left-[calc(-50%+24px)] right-[calc(50%+24px)] top-4 h-[2.4px] rounded bg-[#C9D0E2] ${i % 2 ? "" : "hidden sm:block"}`} />
            )}
            <span className="grid h-[34px] w-[34px] place-items-center rounded-full text-white" style={{ background: s.colour }}>
              <Glyph name={s.icon} size={16} />
            </span>
            <span className="leading-[1.35]">
              <strong className="block text-[14.4px] font-bold tracking-[-.02em]">{s.value}</strong>
              <span className="text-[12px] text-muted">{s.label}</span>
            </span>
          </li>
        ))}
      </ol>
    </ProfileCard>
  );
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** `options` are the skills other people use; a few of them are offered to add. */
export function SkillsCard({ skills, options, canEdit, busy, onChange }) {
  const [text, setText] = useState("");
  const typed = text.trim();
  const has = (name) => skills.some((s) => same(s, name));
  const offered = canEdit
    ? options.filter((name) => !has(name) && name.toLowerCase().includes(typed.toLowerCase())).slice(0, typed ? 8 : Math.max(0, 7 - skills.length))
    : [];

  const add = (name) => {
    if (!name || busy) return;
    setText("");
    if (!has(name)) onChange([...skills, name]);
  };

  return (
    <ProfileCard
      icon="spark"
      tone="violet"
      title="Skills"
      delay="0.28s"
      className="grow"
      aside={<span className="text-muted">{skills.length ? `${skills.length} added` : "None added yet"}</span>}
      action={
        canEdit && (
          <form
            className="flex w-full gap-[7.2px] sm:w-[320px]"
            onSubmit={(e) => {
              e.preventDefault();
              add(typed);
            }}
          >
            <input
              aria-label="New skill"
              placeholder="Type a skill and press Enter"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-[34px] w-full min-w-0 rounded-control border border-line bg-white px-[11.2px] text-[12.8px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <button
              type="submit"
              disabled={!typed || busy}
              className="flex h-[34px] items-center gap-[6.4px] rounded-control border border-line bg-white px-3 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-surface-head disabled:cursor-not-allowed"
            >
              <Glyph name="plus" size={13.6} />
              Add
            </button>
          </form>
        )
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {skills.map((name) => (
          <span
            key={name}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-[9.6px] bg-[#EBEDFD] pl-[12.8px] text-[12.8px] font-semibold text-brand-dark ${canEdit ? "pr-1" : "pr-[12.8px]"}`}
          >
            {name}
            {canEdit && (
              <button
                type="button"
                aria-label={`Remove ${name}`}
                title={`Remove ${name}`}
                disabled={busy}
                onClick={() => onChange(skills.filter((s) => s !== name))}
                className="grid h-[25.6px] w-[25.6px] place-items-center rounded-[7px] transition-colors hover:bg-[#D9DDFB]"
              >
                <Glyph name="x" size={11.2} />
              </button>
            )}
          </span>
        ))}
        {offered.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={`Add ${name}`}
            disabled={busy}
            onClick={() => add(name)}
            className="flex min-h-[30px] items-center gap-[6.4px] rounded-[9.6px] border border-dashed border-[#A9B0C6] bg-white px-[12.8px] text-[12.8px] font-medium text-ink transition-colors hover:border-brand hover:bg-surface"
          >
            <Glyph name="plus" size={12} className="text-brand" />
            {name}
          </button>
        ))}
      </div>
    </ProfileCard>
  );
}
