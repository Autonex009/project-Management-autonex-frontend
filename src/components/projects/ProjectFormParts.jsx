/* eslint-disable react/prop-types */
import { useCallback, useRef, useState } from "react";
import { useClickOutside } from "../../hooks/useClickOutside";
import { Glyph, RowTile } from "../employee/dashParts";
import UserAvatar from "../ui/UserAvatar";

// Pieces of the project window. Every size is the design's size x 0.8.

export const FIELD =
  "h-[41.6px] w-full min-w-0 rounded-control border border-[#A9B0C6] bg-white px-3 text-[13.6px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15";
// Gives the shared Dropdown and DatePicker the same height and edge as FIELD.
export const FIELD_WRAP =
  "[&_.cursor-text]:h-[41.6px] [&_.cursor-text]:border-[#A9B0C6] [&_.cursor-text]:text-[13.6px] [&_button.justify-between]:h-[41.6px] [&_button.justify-between]:border-[#A9B0C6] [&_button.justify-between]:text-[13.6px]";
const NO_ARROWS = "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

export const Needed = () => (
  <span aria-label="needed" className="ml-[3px] text-[#B01732]">
    *
  </span>
);

export function Section({ icon, tone, title, aside, box, className = "", children }) {
  return (
    <section className={`flex min-w-0 flex-col ${box ? "gap-[11.2px] rounded-[13.6px] border border-line px-[15.2px] pb-[15.2px] pt-[13.6px]" : "gap-3"} ${className}`}>
      <header className="flex min-h-8 flex-wrap items-center gap-[9.6px]">
        <RowTile icon={icon} tone={tone} size={32} glyph={16} />
        <h3 className="flex-1 whitespace-nowrap text-[14.4px] font-semibold tracking-[-.02em]">{title}</h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

export const Field = ({ label, needed, note, children }) => (
  <div className="flex min-w-0 flex-col gap-[6.4px]">
    <span className="text-[12.8px] font-semibold">
      {label}
      {needed && <Needed />}
    </span>
    {children}
    {note && <span className="text-[11.2px] text-muted">{note}</span>}
  </div>
);

/** One choice of a row. `colour` and `soft` are shown while it is picked; `tinted` keeps its edge and text coloured always. */
export function Choice({ on, colour, soft, tinted, onClick, className = "", children }) {
  const edge = tinted && { borderColor: `color-mix(in srgb, ${colour} 45%, white)`, color: `color-mix(in srgb, ${colour} 82%, #0F1330)` };
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`flex h-12 min-w-0 items-center justify-center whitespace-nowrap rounded-[11.2px] border-[1.6px] font-semibold text-ink transition-colors ${on ? "" : `border-line bg-white ${tinted ? "hover:bg-surface" : "hover:border-[#A9B0C6]"}`} ${className}`}
      style={{ ...edge, ...(on && { borderColor: colour, background: soft }) }}
    >
      {children}
    </button>
  );
}

export function Face({ on, mouth, colour, soft }) {
  const line = { fill: "none", stroke: on ? "#fff" : colour, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="22.4" height="22.4" className="shrink-0">
      <circle cx="24" cy="24" r="21" fill={on ? colour : soft} stroke={colour} strokeWidth="3" />
      <path d="M16.5 19V21M31.5 19V21" strokeWidth="4.5" {...line} />
      <path d={mouth} strokeWidth="3.6" {...line} />
    </svg>
  );
}

/** A picked person or vendor. No `onRemove` means it has to stay. */
export function Chip({ name, src, note, title, fill, onRemove }) {
  return (
    <span
      title={title}
      className={`inline-flex min-h-[36.8px] max-w-full items-center gap-2 rounded-[10.4px] border border-line bg-white pl-[5.6px] text-[12.8px] font-semibold ${fill ? "w-full animate-fade-in" : ""} ${onRemove ? "pr-[4.8px]" : "pr-3"}`}
    >
      <UserAvatar src={src} name={name} size="h-[25.6px] w-[25.6px] text-[10.4px]" rounded="rounded-[7px]" imgClassName="ring-0" fallbackClassName="bg-[#E1E4FB] text-brand-dark font-bold ring-0" />
      <span className={`min-w-0 leading-[1.25] ${fill ? "flex-1" : ""}`}>
        <span title={name} className="block truncate">
          {name}
        </span>
        {note && <span className="block text-[10.4px] font-medium text-[#8F5200]">{note}</span>}
      </span>
      {onRemove && (
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-[7px] transition-colors hover:bg-surface-head">
          <Glyph name="x" size={12} />
        </button>
      )}
    </span>
  );
}

/**
 * Splits four columns between two groups so the taller one is as short as it can be.
 * Each group also holds its "Add" button.
 */
export const shareColumns = (a, b) => {
  const rows = ([x, y]) => Math.max(Math.ceil((a + 1) / x), Math.ceil((b + 1) / y));
  return [[2, 2], [1, 3], [3, 1]].reduce((best, next) => (rows(next) < rows(best) ? next : best));
};

/** People in equal tiles over `columns`; the "Add" button takes what is left of the last row. */
export const PeopleGrid = ({ columns, count, add, children }) => (
  <div
    className="grid flex-1 auto-rows-fr grid-cols-1 gap-[7.2px] md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
    style={{ "--cols": columns, "--rest": columns - (count % columns) }}
  >
    {children}
    <div className="grid min-w-0 md:[grid-column:span_var(--rest)]">{add}</div>
  </div>
);

const MENU_ROW = "flex w-full items-center gap-2 rounded-option px-[9px] py-[6px] text-left text-[12.8px] text-ink hover:bg-surface-head";

/** Dashed "Add ..." button with a list to search. options: [{ value, label, src }]. `onDelete` adds a bin to every option. */
export function AddPicker({ label, options, onAdd, onDelete, allowCreate, faces, fill }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [fromRight, setFromRight] = useState(false);
  const [text, setText] = useState("");
  const box = useRef(null);
  const typed = text.trim();
  const found = options.filter((o) => o.label.toLowerCase().includes(typed.toLowerCase()));
  const canCreate = allowCreate && typed && !options.some((o) => o.label.toLowerCase() === typed.toLowerCase());

  const close = useCallback(() => {
    setOpen(false);
    setText("");
  }, []);
  useClickOutside(box, close, open);

  const toggle = () => {
    if (open) return close();
    // Opens upwards, or from its right edge, when the list would run past the window's content.
    const area = box.current.closest("[data-form-body]")?.getBoundingClientRect();
    const own = box.current.getBoundingClientRect();
    setUp(Boolean(area) && area.bottom - own.bottom < 215);
    setFromRight(Boolean(area) && own.left + 244 > area.right);
    return setOpen(true);
  };
  const add = (value) => {
    onAdd(value);
    close();
  };

  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className={`inline-flex min-h-[36.8px] items-center gap-[7.2px] whitespace-nowrap rounded-[10.4px] border border-dashed border-[#A9B0C6] bg-white px-[8px] text-[12.8px] text-ink transition-colors hover:border-brand hover:bg-surface ${fill ? "h-full w-full justify-center" : ""}`}
      >
        <Glyph name="plus" size={13.6} className="text-brand-dark" />
        {label}
        <Glyph name="next" size={11} className={`transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div className={`absolute z-20 w-[232px] ${fromRight ? "right-0" : "left-0"} animate-fade-in rounded-control border border-line bg-white p-1 shadow-pop ${up ? "bottom-full mb-1" : "top-full mt-1"}`}>
          <input
            autoFocus
            aria-label="Search"
            placeholder={allowCreate ? "Search or type a new name" : "Search"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (found.length) add(found[0].value);
              else if (canCreate) add(typed);
            }}
            className="mb-1 h-8 w-full rounded-option border border-line px-[9px] text-[12.8px] text-ink outline-none placeholder:text-muted focus:border-brand"
          />
          <ul className="max-h-[158px] overflow-y-auto">
            {found.map((o) => (
              <li key={o.value} className={onDelete ? "group/option flex items-center" : ""}>
                <button type="button" onClick={() => add(o.value)} className={MENU_ROW}>
                  {faces && <UserAvatar src={o.src} name={o.label} size="h-6 w-6 text-[9.6px]" rounded="rounded-[7px]" imgClassName="ring-0" fallbackClassName="bg-[#E1E4FB] text-brand-dark font-bold ring-0" />}
                  <span className="min-w-0 truncate">{o.label}</span>
                </button>
                {onDelete && (
                  <button
                    type="button"
                    aria-label={`Delete ${o.label} for everyone`}
                    title="Delete for everyone"
                    onClick={() => onDelete(o.value)}
                    className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-option text-muted opacity-0 hover:bg-[#FCE8EB] hover:text-[#A3142D] focus-visible:opacity-100 group-hover/option:opacity-100"
                  >
                    <Glyph name="trash" size={12.8} />
                  </button>
                )}
              </li>
            ))}
            {canCreate && (
              <li>
                <button type="button" onClick={() => add(typed)} className={`${MENU_ROW} font-semibold text-brand-dark`}>
                  Add &quot;{typed}&quot;
                </button>
              </li>
            )}
            {!found.length && !canCreate && <li className="px-[9px] py-[6px] text-[12.8px] text-muted">Nothing found</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

const CountLabel = ({ icon, colour, children }) => (
  <span className="flex items-center gap-[6.4px] whitespace-nowrap text-[12.8px] font-semibold">
    <span style={{ color: colour }}>
      <Glyph name={icon} size={14.4} />
    </span>
    {children}
  </span>
);
const STEP = "grid h-full flex-1 place-items-center rounded-[10.4px] text-brand-dark transition-colors hover:bg-brand-soft disabled:text-[#A9B0C6] disabled:hover:bg-transparent";

export function Counter({ name, label, icon, colour, value, onChange }) {
  const number = parseInt(value, 10) || 0;
  return (
    <div className="flex min-w-0 flex-[1_1_96px] flex-col items-center gap-2">
      <CountLabel icon={icon} colour={colour}>
        {label}
      </CountLabel>
      <div className="flex h-[43.2px] w-full max-w-[112px] items-center rounded-[11.2px] border border-[#A9B0C6] bg-white focus-within:border-brand">
        <button type="button" aria-label={`One less, ${label}`} disabled={!number} onClick={() => onChange(number - 1)} className={STEP}>
          <Glyph name="minus" size={13.6} />
        </button>
        <input
          type="number"
          min="0"
          name={name}
          aria-label={label}
          placeholder="0"
          value={value}
          onWheel={(e) => e.currentTarget.blur()}
          onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value, 10) || 0))}
          className={`h-full w-[38px] shrink-0 bg-transparent p-0 text-center text-[18.4px] font-bold text-ink outline-none placeholder:text-muted ${NO_ARROWS}`}
        />
        <button type="button" aria-label={`One more, ${label}`} onClick={() => onChange(number + 1)} className={STEP}>
          <Glyph name="plus" size={13.6} />
        </button>
      </div>
    </div>
  );
}

export const FixedCount = ({ label, icon, colour, value }) => (
  <div className="flex min-w-0 flex-[1_1_74px] flex-col items-center gap-2">
    <CountLabel icon={icon} colour={colour}>
      {label}
    </CountLabel>
    <output className="grid h-[43.2px] w-full max-w-[73.6px] place-items-center rounded-[11.2px] bg-surface-head text-[18.4px] font-bold">{value}</output>
  </div>
);

export const PlusSign = () => (
  <span aria-hidden="true" className="hidden h-[43.2px] place-items-center self-end text-muted md:grid">
    <Glyph name="plus" size={12.8} />
  </span>
);

export function TimeBox({ name, label, needed, unit, icon, tone, value, onChange, placeholder }) {
  return (
    <label className="flex min-w-0 items-center gap-[11.2px] rounded-[12.8px] border border-line px-[13.6px] py-3">
      <RowTile icon={icon} tone={tone} size={36.8} glyph={18.4} />
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-muted">
          {label}
          {needed && <Needed />}
        </span>
        <span className="mt-0.5 flex items-baseline gap-[5.6px]">
          <input
            type="number"
            min="0"
            step="0.1"
            name={name}
            placeholder={placeholder}
            value={value}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) => onChange(e.target.value)}
            className={`h-[30.4px] w-[62.4px] rounded-[7.2px] border border-[#A9B0C6] bg-white px-[7.2px] text-[16px] font-bold text-ink outline-none placeholder:font-normal placeholder:text-[#8A91A8] focus:border-brand focus:ring-2 focus:ring-brand/15 ${NO_ARROWS}`}
          />
          {unit && <span className="text-[12px] text-muted">{unit}</span>}
        </span>
      </span>
    </label>
  );
}
