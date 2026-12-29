/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Glyph, RowTile } from "../employee/dashParts";
import great from "../../assets/moods/great.webp";
import greatStill from "../../assets/moods/great-still.webp";
import low from "../../assets/moods/low.webp";
import lowStill from "../../assets/moods/low-still.webp";
import okay from "../../assets/moods/okay.webp";
import okayStill from "../../assets/moods/okay-still.webp";
import stressed from "../../assets/moods/stressed.webp";
import stressedStill from "../../assets/moods/stressed-still.webp";

// Pieces of the daily check-in window. Every size is the design's size x 0.8.

const PICKED = "border-brand bg-[#F3F5FF]";
const NOT_PICKED = "border-line bg-white hover:border-[#A9B0C6]";
const pick = (on) => `border-[1.6px] text-ink transition-colors ${on ? PICKED : NOT_PICKED}`;

export function Question({ icon, tone, title, required, children }) {
  return (
    <section className="flex flex-col gap-[10.4px]">
      <h3 className="flex items-center gap-[8.8px] text-[14.4px] font-semibold tracking-[-.02em] text-ink">
        <RowTile icon={icon} tone={tone} size={28.8} glyph={14.4} />
        <span>
          {title}
          {required && (
            <span aria-label="needed" className="ml-1 text-[#B01732]">
              *
            </span>
          )}
        </span>
      </h3>
      {children}
    </section>
  );
}

const Tick = ({ size, glyph, className = "" }) => (
  <span className={`grid shrink-0 place-items-center rounded-full bg-brand text-white ${className}`} style={{ width: size, height: size }}>
    <Glyph name="check" size={glyph} className="[stroke-width:3]" />
  </span>
);

const Windows = ({ spots, size, radius }) =>
  spots.map(([x, y, fill]) => <rect key={`${x}-${y}`} x={x} y={y} width={size} height={size} rx={radius} fill={fill} />);

const LIT = "#FFD98A";
const DIM = "#DDE1FB";

const OfficePicture = () => (
  <>
    <rect x="24" y="28" width="32" height="45" rx="4" fill="#8F9AF5" />
    <rect x="50" y="8" width="44" height="65" rx="5" fill="#3442D9" />
    <Windows size={7} radius={1.5} spots={[[57, 16, LIT], [57, 28, DIM], [57, 40, DIM], [69, 16, DIM], [69, 28, DIM], [69, 40, LIT], [81, 16, DIM], [81, 28, LIT], [81, 40, DIM]]} />
    <rect x="66" y="56" width="12" height="17" rx="2" fill="#1C2699" />
    <Windows size={6} radius={1.5} spots={[[31, 36, "#fff"], [41, 36, "#fff"], [31, 48, "#fff"], [41, 48, LIT]]} />
    <circle cx="108" cy="58" r="10" fill="#2FA483" />
    <path d="M108 58V73" stroke="#075A44" strokeWidth="3" strokeLinecap="round" />
  </>
);

const HomePicture = () => (
  <>
    <rect x="38" y="36" width="56" height="37" rx="4" fill="#CDBBF7" />
    <path d="M30 39L66 9L102 39" fill="none" stroke="#6D45DB" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="84" y="11" width="8" height="15" rx="2" fill="#6D45DB" />
    <rect x="58" y="50" width="16" height="23" rx="3" fill="#5230B0" />
    <circle cx="70" cy="62" r="1.6" fill={LIT} />
    <Windows size={10} radius={2} spots={[[44, 46, LIT], [78, 46, LIT]]} />
    <circle cx="18" cy="60" r="9" fill="#2FA483" />
    <path d="M18 60V73" stroke="#075A44" strokeWidth="3" strokeLinecap="round" />
  </>
);

const PLACES = [
  { mode: "WFO", label: "Office", text: "Coming in today", Picture: OfficePicture },
  { mode: "WFH", label: "Home", text: "Working from home", Picture: HomePicture },
];

export function PlacePicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Where are you working today" className="flex gap-[9.6px]">
      {PLACES.map(({ mode, label, text, Picture }) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          onClick={() => onChange(mode)}
          className={`relative flex min-w-0 flex-1 flex-col items-center gap-[8.8px] rounded-[13.6px] px-2 py-3 ${pick(value === mode)}`}
        >
          <svg aria-hidden="true" viewBox="0 0 132 78" width="105.6" height="62.4">
            <path d="M4 74H128" stroke="#A9B0C6" strokeWidth="3" strokeLinecap="round" />
            <Picture />
          </svg>
          <span className="text-center leading-[1.35]">
            <strong className="block text-[14.4px] font-bold">{label}</strong>
            <span className="text-[12px] text-muted">{text}</span>
          </span>
          {value === mode && <Tick size={20.8} glyph={11.2} className="absolute right-[8.8px] top-[8.8px]" />}
        </button>
      ))}
    </div>
  );
}

export function FloorPicker({ floors, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Which floor" className="grid grid-cols-4 gap-2">
      {floors.map((floor) => (
        <button
          key={floor}
          type="button"
          role="radio"
          aria-checked={value === floor}
          aria-label={`Floor ${floor}`}
          onClick={() => onChange(floor)}
          className={`flex h-[54.4px] flex-col items-center justify-center rounded-[11.2px] border-[1.6px] leading-[1.2] transition-colors ${
            value === floor ? "border-brand bg-brand text-white" : `${NOT_PICKED} text-ink`
          }`}
        >
          <strong className="text-[18.4px] font-bold tracking-[-.02em]">{floor}</strong>
          <span className="text-[11.2px] font-medium">Floor</span>
        </button>
      ))}
    </div>
  );
}

const MOODS = [
  { value: "great", label: "Great", face: great, still: greatStill, strong: "#0B7D62", soft: "#DFF4EB" },
  { value: "okay", label: "Okay", face: okay, still: okayStill, strong: "#1F6FC0", soft: "#E4F0FD" },
  { value: "low", label: "Low energy", face: low, still: lowStill, strong: "#B86400", soft: "#FFF0D6" },
  { value: "stressed", label: "Stressed", face: stressed, still: stressedStill, strong: "#D12F49", soft: "#FCE8EB" },
];

export function MoodPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="How are you feeling" className="grid grid-cols-4 gap-2">
      {MOODS.map((m) => {
        const on = value === m.value;
        return (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(m.value)}
            className={`flex min-w-0 flex-col items-center gap-[7px] rounded-[12.8px] border-[1.6px] px-0.5 pb-[10.6px] pt-[11.2px] text-[11px] font-semibold text-ink transition-colors sm:whitespace-nowrap sm:text-[12px] ${on ? "" : NOT_PICKED}`}
            style={on ? { borderColor: m.strong, background: m.soft } : undefined}
          >
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet={m.still} />
              <img src={m.face} alt="" width="44" height="44" draggable={false} className={`h-11 w-11 transition-transform duration-200 ${on ? "scale-110" : ""}`} />
            </picture>
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

function ProjectRow({ name, note, on, onClick }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-[11.2px] rounded-[11.2px] px-[12.8px] py-[7.2px] text-left ${pick(on)}`}
    >
      <span className={`grid h-[20.8px] w-[20.8px] shrink-0 place-items-center rounded-[6.4px] border-[1.6px] text-white ${on ? "border-brand bg-brand" : "border-[#A9B0C6] bg-white"}`}>
        {on && <Glyph name="check" size={11.2} className="[stroke-width:3]" />}
      </span>
      <span className="min-w-0 flex-1 break-words text-[13.6px] font-semibold">{name}</span>
      <span className="text-[11.2px] text-muted">{note}</span>
    </button>
  );
}

function AddProject({ options, onAdd }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const box = useRef(null);
  const found = options.filter((o) => (o.label || "").toLowerCase().includes(text.trim().toLowerCase()));

  const close = () => {
    setOpen(false);
    setText("");
  };
  const add = (id) => {
    onAdd(id);
    close();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!box.current?.contains(e.target)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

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
        onClick={() => (open ? close() : setOpen(true))}
        className="flex h-[41.6px] w-full items-center gap-[9.6px] rounded-[11.2px] border border-dashed border-[#A9B0C6] px-[12.8px] text-left text-[12.8px] text-ink transition-colors hover:border-brand hover:bg-surface"
      >
        <Glyph name="plus" size={15.2} className="text-brand-dark" />
        <span className="flex-1">Add another project</span>
        <Glyph name="next" size={13} className={`transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 animate-fade-in rounded-control border border-line bg-white p-1 shadow-pop">
          <input
            autoFocus
            aria-label="Search projects"
            placeholder="Search projects"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && found.length) {
                e.preventDefault();
                add(found[0].value);
              }
            }}
            className="mb-1 h-8 w-full rounded-option border border-line px-[10px] text-[12.8px] text-ink outline-none placeholder:text-muted focus:border-brand"
          />
          <ul className="max-h-[140px] overflow-y-auto">
            {found.map((o) => (
              <li key={o.value}>
                <button type="button" onClick={() => add(o.value)} className="w-full truncate rounded-option px-[10px] py-[7px] text-left text-[12.8px] text-ink hover:bg-surface-head">
                  {o.label}
                </button>
              </li>
            ))}
            {!found.length && <li className="px-[10px] py-[7px] text-[12.8px] text-muted">No projects found</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** allocated: [{ project_id, project_name }], others: [{ value, label }] */
export function ProjectPicker({ allocated, others, selected, onToggle }) {
  const isAllocated = (id) => allocated.some((p) => p.project_id === id);
  const added = selected.filter((id) => !isAllocated(id));
  return (
    <div className="flex flex-col gap-[7.2px]">
      {!allocated.length && !added.length && <p className="text-[12.8px] text-muted">You have no allocated projects. Add the one you are working on.</p>}
      {allocated.map((p) => (
        <ProjectRow key={p.project_id} name={p.project_name} note="Allocated" on={selected.includes(p.project_id)} onClick={() => onToggle(p.project_id)} />
      ))}
      {added.map((id) => (
        <ProjectRow key={id} name={others.find((o) => o.value === id)?.label || "Project"} note="Added by you" on onClick={() => onToggle(id)} />
      ))}
      <AddProject options={others.filter((o) => !selected.includes(o.value))} onAdd={onToggle} />
    </div>
  );
}

const Badge = ({ tone, children }) => (
  <span className={`whitespace-nowrap rounded-[9.6px] border px-[8.8px] py-[1.6px] text-[11.2px] font-semibold ${tone}`}>{children}</span>
);
const AMBER = "border-[#EBC06A] bg-[#FFEFCF] text-[#6B4100]";
const GREEN = "border-[#8FCDB6] bg-[#DFF4EB] text-[#075A44]";

const Dot = ({ on }) => (on ? <Tick size={19.2} glyph={10.4} /> : <span className="h-[19.2px] w-[19.2px] shrink-0 rounded-full border-[1.6px] border-[#A9B0C6] bg-white" />);

const LunchText = ({ title, text, className = "" }) => (
  <span className="min-w-0 flex-1 leading-[1.45]">
    <strong className={`block text-[12.8px] font-semibold ${className}`}>{title}</strong>
    <span className="block text-[12px] text-muted">{text}</span>
  </span>
);

/** closed: null while booking is open, otherwise the reason to show */
export function LunchPicker({ value, onChange, closed, menu, loading, meal, onMeal }) {
  const row = "flex w-full items-center gap-[10.4px] px-[12.8px] py-[10.4px] text-left text-ink";
  return (
    <div role="radiogroup" aria-label="Lunch" className="overflow-hidden rounded-control border border-line">
      <div className={`border-b border-line ${closed ? "bg-surface-sunken" : ""}`}>
        {closed ? (
          <div className={row}>
            <Glyph name="lock" size={15.2} className="text-[#5D657F]" />
            <LunchText title="Canteen, 6th floor" text={closed} className="text-muted" />
            <Badge tone={AMBER}>Closed</Badge>
          </div>
        ) : (
          <button type="button" role="radio" aria-checked={value === "canteen"} onClick={() => onChange("canteen")} className={`${row} transition-colors hover:bg-surface`}>
            <Dot on={value === "canteen"} />
            <LunchText title="Canteen, 6th floor" text="Book before 11:00 AM" />
            <Badge tone={GREEN}>Open</Badge>
          </button>
        )}
        {!closed && value === "canteen" && (
          <div className="px-[12.8px] pb-[10.4px]">
            {loading || !menu.length ? (
              <p className="text-[12px] text-muted">{loading ? "Loading today's menu" : "The standard meal is served today."}</p>
            ) : (
              <div role="radiogroup" aria-label="Meal" className="grid grid-cols-1 gap-[7.2px] sm:grid-cols-2">
                {menu.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={meal?.id === item.id}
                    onClick={() => onMeal(item)}
                    className={`flex min-w-0 items-center gap-[7.2px] rounded-control-sm px-[9.6px] py-[7.2px] text-left text-[12px] ${pick(meal?.id === item.id)}`}
                  >
                    <i
                      role="img"
                      aria-label={item.is_veg ? "Veg" : "Non-veg"}
                      title={item.is_veg ? "Veg" : "Non-veg"}
                      className={`h-2 w-2 shrink-0 rounded-full ${item.is_veg ? "bg-[#0B7D62]" : "bg-[#D12F49]"}`}
                    />
                    <span className="min-w-0 flex-1 break-words font-semibold">{item.name}</span>
                    <Badge tone={item.extra_charge ? AMBER : GREEN}>{item.extra_charge ? `+₹${item.extra_charge}` : "Free"}</Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <button type="button" role="radio" aria-checked={value === "none"} onClick={() => onChange("none")} className={`${row} transition-colors hover:bg-surface`}>
        <Dot on={value === "none"} />
        <LunchText title="No lunch plan" text="I will arrange my own meal today" />
      </button>
    </div>
  );
}
