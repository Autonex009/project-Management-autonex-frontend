/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import UserAvatar from "../ui/UserAvatar";
import { Glyph, SOFT } from "../employee/dashParts";

// The person's ID badge. It hangs from a strap and swings once when the page
// opens (.badge-swing in index.css). Sizes are kept small enough
// for the whole profile to fit a 700px high window without scrolling.

const COLOURS = [
  ["Indigo", "#2733C2"],
  ["Blue", "#14508F"],
  ["Green", "#0A5F4B"],
  ["Violet", "#5230B0"],
  ["Dark", "#1B2156"],
];
const COLOUR_KEY = "profile-badge-colour";

const readColour = () => {
  try {
    const saved = localStorage.getItem(COLOUR_KEY);
    return COLOURS.some(([, hex]) => hex === saved) ? saved : COLOURS[0][1];
  } catch {
    return COLOURS[0][1];
  }
};

function StrapSide({ angle, colour, shade }) {
  const side = Math.sign(angle);
  const band = { x: -18, y: -190, width: 36, height: 190 };
  return (
    <g filter="url(#badge-soft)">
      <g transform={`translate(140 112) rotate(${angle})`}>
        <rect {...band} fill={colour} className="transition-[fill] duration-300" />
        <rect {...band} fill="url(#badge-weave)" />
        <rect {...band} fill="url(#badge-strap)" />
        <path d="M-14.5-190V0M14.5-190V0" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.3" strokeDasharray="4 3" />
        <text transform={`translate(${5 * side} -64) rotate(${-90 * side})`} textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" letterSpacing=".5">
          Autonex
        </text>
        {shade && <rect {...band} fill="#0A0E2E" opacity=".3" />}
      </g>
    </g>
  );
}

function Strap({ colour }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 280 186"
      width="224"
      height="148.8"
      className="pointer-events-none absolute left-1/2 top-[-34px] z-[2] -ml-[112px] overflow-hidden font-sans"
    >
      <defs>
        <pattern id="badge-weave" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0H5M0 2.5H5" stroke="#fff" strokeOpacity=".13" />
          <path d="M0 1.25H5" stroke="#000" strokeOpacity=".14" />
        </pattern>
        <linearGradient id="badge-strap">
          <stop offset="0" stopColor="#000" stopOpacity=".34" />
          <stop offset=".22" stopColor="#000" stopOpacity="0" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".34" />
        </linearGradient>
        <linearGradient id="badge-metal">
          <stop offset="0" stopColor="#7C849C" />
          <stop offset=".18" stopColor="#EEF0F6" />
          <stop offset=".36" stopColor="#A9B0C4" />
          <stop offset=".6" stopColor="#FFFFFF" />
          <stop offset=".82" stopColor="#9AA2B8" />
          <stop offset="1" stopColor="#5F6780" />
        </linearGradient>
        <linearGradient id="badge-metal-down" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#1B2145" stopOpacity=".38" />
        </linearGradient>
        <filter id="badge-soft" x="-40%" y="-40%" width="180%" height="190%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0A0E2E" floodOpacity=".32" />
        </filter>
      </defs>
      <StrapSide angle={38} colour={colour} shade />
      <StrapSide angle={-38} colour={colour} />
      <g filter="url(#badge-soft)" stroke="#5F6780" strokeWidth=".8">
        <path d="M112 92H168L161 120H119z" fill="url(#badge-metal)" stroke="none" />
        <path d="M112 92H168L161 120H119z" fill="url(#badge-metal-down)" strokeWidth="1" />
        {[126, 154].map((x) => (
          <g key={x} stroke="none">
            <circle cx={x} cy="106" r="3.2" fill="#6A7189" />
            <circle cx={x} cy="105.2" r="1.3" fill="#fff" />
          </g>
        ))}
        <rect x="134" y="119" width="12" height="9" rx="2" fill="url(#badge-metal)" />
        <rect x="130.5" y="127" width="19" height="8" rx="4" fill="url(#badge-metal)" />
        <path d="M133 135H147V150C147 154 151 156 151 163a11 11 0 0 1-22 0C129 156 133 154 133 150z" fill="url(#badge-metal)" strokeWidth="1" />
        <path d="M140 156a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13z" fill="#4A5270" stroke="none" />
        <path d="M147 139h4.5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H147z" fill="url(#badge-metal)" />
        <path d="M136.5 138V150" stroke="#fff" strokeOpacity=".9" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function Cover({ colour, id }) {
  return (
    <div className="relative h-[114px] px-[19.2px] py-[11px] text-white transition-colors duration-300" style={{ background: colour }}>
      <svg aria-hidden="true" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="badge-sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".16" />
            <stop offset=".5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#05082A" stopOpacity=".3" />
          </linearGradient>
        </defs>
        <rect width="360" height="172" fill="url(#badge-sheen)" />
        <g fill="#fff">
          <path d="M345 58L424.7 104V196L345 242L265.3 196V104z" fillOpacity=".1" />
          <path d="M345 92L395.2 121V179L345 208L294.8 179V121z" fillOpacity=".1" />
          <path d="M8 102L72.1 139V213L8 250L-56.1 213V139z" fillOpacity=".07" />
        </g>
      </svg>
      <i aria-hidden="true" className="relative mx-auto mb-[6px] block h-[12.8px] w-[62.4px] rounded-full bg-[#DDE0EA] shadow-[inset_0_3px_4px_rgba(8,12,50,.45)]" />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-[8.8px] text-[15.2px] font-bold tracking-[-.02em]">
          <svg width="27.2" height="27.2" viewBox="0 0 38 38" aria-hidden="true">
            <rect width="38" height="38" rx="9" fill="#1B2156" />
            <path d="M24.5 25.5A8.5 8.5 0 1 0 19 27.5h4.5L18.8 24" fill="none" stroke="#fff" strokeWidth="4" />
          </svg>
          Autonex
        </span>
        {id && (
          <span title="Employee ID" className="flex h-[25.6px] items-center gap-[4.8px] rounded-full bg-[rgba(8,12,50,.3)] px-[10.4px] text-[12.8px] font-bold tabular-nums">
            <Glyph name="card" size={13.6} />
            {id}
          </span>
        )}
      </div>
    </div>
  );
}

const MENU_ITEM = "flex h-[36.8px] w-full items-center gap-[8.8px] whitespace-nowrap rounded-option px-[11.2px] text-left text-[12.8px] font-semibold transition-colors hover:bg-surface-head";

function PhotoMenu({ hasPhoto, busy, onUpload, onRemove }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (action) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={box}>
      <button
        type="button"
        aria-label="Change photo"
        title="Change photo"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-brand transition-colors hover:bg-surface-head disabled:cursor-wait"
      >
        <Glyph name={busy ? "retry" : "camera"} size={16} className={busy ? "animate-spin" : ""} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Photo"
          className="absolute left-1/2 top-[calc(100%+12.8px)] z-[3] -ml-[83px] w-[166px] animate-scale-in rounded-control border border-line bg-white p-1 text-ink shadow-[0_18px_40px_rgba(13,18,48,.22)]"
        >
          <button type="button" role="menuitem" onClick={pick(onUpload)} className={MENU_ITEM}>
            <Glyph name="camera" size={15.2} />
            Upload a photo
          </button>
          {hasPhoto && (
            <button type="button" role="menuitem" onClick={pick(onRemove)} className={`${MENU_ITEM} text-[#A3142D]`}>
              <Glyph name="trash" size={15.2} />
              Remove photo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const LINK = "flex h-[34px] flex-1 items-center justify-center gap-[7.2px] whitespace-nowrap rounded-control border border-line bg-white px-2 text-[12.8px] font-semibold text-ink transition-colors hover:bg-surface-head disabled:cursor-not-allowed disabled:opacity-60";

/** facts: [{ label, value, icon, tone }]. `photo` is null when the photo cannot be changed. */
export default function IdBadge({ id, name, avatarUrl, designation, status, facts, photo, dashboardHref }) {
  const [colour, setColour] = useState(readColour);
  const active = status.toLowerCase() === "active";

  const chooseColour = (hex) => {
    setColour(hex);
    try {
      localStorage.setItem(COLOUR_KEY, hex);
    } catch {
      /* no storage: the colour lasts until the page closes */
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[336px] flex-[1_1_288px] flex-col gap-[9px] md:mx-0">
      <div className="badge-swing relative pt-[84px]">
        <section
          aria-label="Employee card"
          className="overflow-hidden rounded-[22.4px] border border-line bg-white shadow-[0_2px_4px_rgba(13,18,48,.1),0_21px_40px_rgba(13,18,48,.2)]"
        >
          <Cover colour={colour} id={id} />
          <div className="relative flex flex-col items-center border-b-8 px-[20.8px] pb-[10px] transition-colors duration-300" style={{ borderColor: colour }}>
            <div
              className="relative z-[1] -mt-[54px] h-[108px] w-[108px] rounded-[27px] border-4 border-white bg-[linear-gradient(160deg,#FFFFFF,#E4E7F2)] shadow-[0_10px_19px_rgba(13,18,48,.18)]"
              style={{ "--badge": colour }}
            >
              <UserAvatar
                src={avatarUrl}
                name={name}
                size="h-full w-full text-[38px]"
                rounded="rounded-[23px]"
                imgClassName="ring-0"
                fallbackClassName="bg-transparent !text-[color:var(--badge)] font-bold tracking-[-.03em] ring-0"
              />
              {photo && <PhotoMenu hasPhoto={Boolean(avatarUrl)} busy={photo.busy} onUpload={photo.onUpload} onRemove={photo.onRemove} />}
            </div>

            <h1 className="mt-[11px] flex max-w-full items-center gap-[7.2px] text-center text-[21px] font-bold leading-[1.2] tracking-[-.035em] text-ink">
              <span className="min-w-0 break-words">{name || "No name"}</span>
              {active && (
                <span title="Verified" className="text-[#1F6FC0]">
                  <Glyph name="verified" size={19.2} />
                </span>
              )}
            </h1>
            <div className="mb-1 mt-[5px] flex max-w-full items-center justify-center gap-[5.6px] text-[12px] font-semibold">
              <span
                className="flex h-[25.6px] min-w-0 items-center gap-[5.6px] rounded-full px-[8.8px] text-white transition-colors duration-300"
                style={{ background: colour }}
              >
                <Glyph name="case" size={12.8} />
                <span title={designation} className="truncate">{designation || "Team member"}</span>
              </span>
              <span
                className={`flex h-[25.6px] shrink-0 items-center gap-[4.8px] rounded-full border px-[8.8px] capitalize ${
                  active ? "border-[#8FCDB6] bg-[#DFF4EB] text-[#075A44]" : "border-line bg-surface-sunken text-ink"
                }`}
              >
                {active && <Glyph name="checkCircle" size={12.8} />}
                {status}
              </span>
            </div>

            <dl className="w-full">
              {facts.map((f) => (
                <div key={f.label} className="flex items-center gap-[10.4px] border-b border-[#E3E7F0] py-[4.5px] text-[12.8px] last:border-b-0">
                  <span className={`grid h-[27px] w-[27px] shrink-0 place-items-center rounded-[8px] ${SOFT[f.tone]}`}>
                    <Glyph name={f.icon} size={15.2} />
                  </span>
                  <dt className="flex-1 text-muted">{f.label}</dt>
                  <dd className="text-right font-bold text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>

            <div role="group" aria-label="Card colour" className="flex w-full items-center justify-between border-t border-line pt-2">
              <span className="flex items-center gap-[7.2px] text-[12.8px] text-muted">
                <Glyph name="palette" size={15.2} className="text-brand" />
                Colour
              </span>
              <span className="flex gap-[5.6px]">
                {COLOURS.map(([label, hex]) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-pressed={hex === colour}
                    onClick={() => chooseColour(hex)}
                    className={`h-[26px] w-[26px] rounded-full border-[3px] transition-colors ${hex === colour ? "border-ink" : "border-white hover:border-line"}`}
                    style={{ background: hex }}
                  />
                ))}
              </span>
            </div>
          </div>
        </section>
        <Strap colour={colour} />
      </div>

      {(photo || dashboardHref) && (
        <div className="flex gap-[8.8px]">
          {photo && (
            <button type="button" onClick={photo.onSlack} disabled={photo.busy} title="Use my Slack photo" className={LINK}>
              <Glyph name="msg" size={14.4} className="text-[#6D45DB]" />
              Sync with Slack
            </button>
          )}
          {dashboardHref && (
            <Link to={dashboardHref} className={LINK}>
              <Glyph name="grid" size={14.4} className="text-brand" />
              Dashboard
            </Link>
          )}
        </div>
      )}
      {photo?.error && <p className="text-center text-[12px] text-[#A3142D]">{photo.error}</p>}
    </div>
  );
}
