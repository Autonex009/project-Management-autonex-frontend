/* eslint-disable react/prop-types, react-refresh/only-export-components */
// Pieces shared by the cards on the employee pages. Every size is the design's size x 0.8.

const PATHS = {
  alert: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v6M12 16v1",
  bell: "M5 17h14l-2-3V10a5 5 0 0 0-10 0v4zM10 21h4",
  back: "M15 5l-7 7 7 7",
  backYear: "M18.5 5l-7 7 7 7M11.5 5l-7 7 7 7",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  book: "M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2c2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14",
  build: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500.9 1.200.9 2.100h5.200c0-.9.3-1.600.9-2.100A6 6 0 0 0 12 3",
  cal: "M4 5h16v16H4zM8 2v5M16 2v5M4 10h16",
  calCheck: "M4 5h16v16H4zM8 2v5M16 2v5M8 14l3 3 5-5",
  camera: "M4 7h4l2-3h4l2 3h4v13H4zM12 9.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7",
  cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6",
  card: "M3 5h18v14H3zM9 9a2 2 0 1 0 0 4a2 2 0 1 0 0-4M6 16c1-2 5-2 6 0M15 10h3M15 14h3",
  case: "M3 8h18v12H3zM9 8V4h6v4M9 8v12M15 8v12",
  check: "M5 12l5 5 9-10",
  checkCircle: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 12l3 3 5-6",
  clip: "M6 5h12v16H6zM9 3h6v4H9zM9 12h6M9 16h4",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2",
  doc: "M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7",
  edit: "M12 4H4v16h16v-8M10 14l1-4 8-8 3 3-8 8z",
  eye: "M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  finger: "M6 11a6 6 0 0 1 12 0v3M9 20c1-2 1-5 1-9a2 2 0 0 1 4 0c0 4 0 7-1 10M6 15c0 2-.5 3-1 4M18 17c0 1 0 2-.5 3",
  flag: "M5 21V4M5 4h13l-3 4 3 4H5",
  folder: "M3 6h6l2 3h10v11H3zM8 13v3M12 13v4M16 13v2",
  gift: "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C9 7 7 6 7 4.500S10 2 12 7c2-5 5-4 5-2.500S15 7 12 7",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  heart: "M12 20C5 15 3 11 3 8a4.500 4.500 0 0 1 9-1a4.500 4.500 0 0 1 9 1c0 3-2 7-9 12z",
  history: "M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2",
  home: "M4 11l8-7 8 7v10H4zM9 21v-7h6v7",
  info: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7v.1",
  layers: "M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5",
  link: "M9 15l6-6M10 7l2-2a4 4 0 0 1 6 6l-2 2M14 17l-2 2a4 4 0 0 1-6-6l2-2",
  list: "M10 6h11M10 12h11M10 18h11M3 6l1.500 1.500L7 4.500M3 12l1.500 1.500L7 10.500M3 18l1.500 1.500L7 16.500",
  lock: "M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11",
  lunch: "M5 3v5c0 4 6 4 6 0V3M8 3v18M17 21V3c-3 2-3 8 0 10",
  mail: "M3 5h18v14H3zM3 7l9 7 9-7",
  medal: "M12 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10M9 13l-1 8 4-2 4 2-1-8",
  minus: "M5 12h14",
  msg: "M4 5h16v11H10l-5 4v-4H4z",
  next: "M9 5l7 7-7 7",
  nextYear: "M5.5 5l7 7-7 7M12.5 5l7 7-7 7",
  okay: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 15h8M9 9v1M15 9v1",
  out: "M10 4H4v16h6M9 12h12M17 8l4 4-4 4",
  palette: "M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.300-2.600-.8-1.400.2-2.900 1.700-2.900H18a3 3 0 0 0 3-3C21 7 17 3 12 3M7.500 12v.1M9.500 8v.1M14.500 8v.1",
  pay: "M3 5h18v14H3zM3 10h18M7 15h4",
  phone: "M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2",
  pin: "M12 21c5-5.500 7-8.500 7-11.500A7 7 0 0 0 5 9.500C5 12.500 7 15.500 12 21M12 7a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5",
  play: "M7 4l12 8-12 8z",
  plus: "M12 5v14M5 12h14",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  retry: "M20 11a8 8 0 0 0-14.500-4L3 9.500M3 4v5.500h5.500M4 13a8 8 0 0 0 14.500 4l2.500-2.500M21 20v-5.500h-5.500",
  rupee: "M6 4h12M6 9h12M6 4c9 0 9 10 0 10l8 7",
  sad: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 16c2-3 6-3 8 0M9 9v1M15 9v1",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4z",
  shield: "M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-4.500",
  smile: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 14c2 3 6 3 8 0M9 9v1M15 9v1",
  sort: "M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4",
  spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  star: "M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z",
  target: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6",
  tree: "M3 3h7v7H3zM14 14h7v7h-7zM6.500 10v7.500H14",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  trophy: "M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8",
  user: "M12 3.500a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4.500 3.500-6.500 8-6.500s8 2 8 6.500",
  userPlus: "M10 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M3 21c0-4 3-6 7-6s7 2 7 6M20 7v6M17 10h6",
  users: "M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-1-5-4-6",
  verified: "M12 2.500l2.600 2 3.200-.2.8 3.100 2.700 1.800-1.200 3 1.200 3-2.700 1.800-.8 3.100-3.200-.2-2.600 2-2.600-2-3.200.2-.8-3.100-2.700-1.800 1.200-3-1.200-3 2.700-1.800.8-3.100 3.200.2zM8.500 12l2.500 2.500 4.500-5",
  warn: "M12 3l10 18H2zM12 10v5M12 18v.1",
  x: "M6 6l12 12M18 6L6 18",
};

export function Glyph({ name, size = 16, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export const SOLID = {
  amber: "bg-[#B86400]",
  brand: "bg-brand",
  green: "bg-[#0B7D62]",
  blue: "bg-[#1F6FC0]",
  violet: "bg-[#6D45DB]",
};

export const SOFT = {
  red: "bg-[#FCE8EB] text-[#A3142D]",
  brand: "bg-[#EBEDFD] text-[#2733C2]",
  violet: "bg-[#F1EBFE] text-[#5230B0]",
  amber: "bg-[#FFF0D6] text-[#8F5200]",
  blue: "bg-[#E4F0FD] text-[#1558A8]",
  green: "bg-[#E1F4EC] text-[#075A44]",
};

const GLOW = {
  amber: ["255,176,20", "255,222,70"],
  brand: ["70,100,255", "110,200,255"],
  green: ["0,200,140", "80,230,215"],
  blue: ["0,150,255", "70,225,250"],
  violet: ["139,92,246", "216,140,255"],
};

/** Soft light of the tone in a card's two upper corners. */
const glow = (tone) => {
  const [left, right] = GLOW[tone];
  return `radial-gradient(90% 168px at 0% 0%, rgba(${left},.1), rgba(${left},0) 100%), radial-gradient(70% 152px at 100% 0%, rgba(${right},.085), rgba(${right},0) 100%), #fff`;
};

const TILE = { amber: "#B86400", brand: "#3442D9", green: "#0B7D62", blue: "#1F6FC0", violet: "#6D45DB" };

/** White tile with a coloured icon, for tinted backgrounds. */
export function WhiteTile({ icon, tone, size = 33.6, glyph = 16.8 }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[9px] bg-white"
      style={{
        width: size,
        height: size,
        color: TILE[tone],
        boxShadow: `0 1px 2px rgba(13,18,48,.07), 0 2.4px 6.4px -1.6px ${TILE[tone]}33`,
      }}
    >
      <Glyph name={icon} size={glyph} />
    </span>
  );
}

const PILL = {
  amber: "border-[#EBC06A] bg-[#FFEFCF] text-[#6B4100]",
  green: "border-[#8FCDB6] bg-[#DFF4EB] text-[#075A44]",
  brand: "border-[#B9C1F7] bg-[#EBEDFD] text-[#2733C2]",
  red: "border-[#EDA9B4] bg-[#FCE8EB] text-[#A3142D]",
  sky: "border-[#A3C8F0] bg-[#E4F0FD] text-[#1558A8]",
  neutral: "border-line bg-surface-sunken text-ink",
};

/** Tinted square that leads a row. */
export function RowTile({ icon, tone, size = 37, glyph = 18 }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[9px] ${SOFT[tone]}`}
      style={{ width: size, height: size }}
    >
      <Glyph name={icon} size={glyph} />
    </span>
  );
}

export function Pill({ tone = "neutral", icon, children }) {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-[10px] border px-[9px] py-[1.6px] text-[11.2px] font-semibold leading-[1.45] ${PILL[tone]}`}
    >
      {icon && <Glyph name={icon} size={12} />}
      {children}
    </span>
  );
}

export function SmallButton({ icon, trailing, children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-[30.4px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control-sm border border-line bg-white px-[10.4px] text-[12px] font-semibold text-brand-dark transition-colors hover:bg-surface-head ${className}`}
      {...props}
    >
      {icon && <Glyph name={icon} size={13.6} />}
      {children}
      {trailing && <Glyph name={trailing} size={12} />}
    </button>
  );
}

export function CardHead({ icon, tone, title, subtitle, children }) {
  return (
    <div className="flex min-h-[35px] flex-wrap items-center gap-[10.4px]">
      <WhiteTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1 basis-[112px] leading-[1.4]">
        <h2 className="text-[14.4px] font-semibold tracking-[-.02em] text-ink">{title}</h2>
        {subtitle && <p className="text-[12px] text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function DashCard({ tone, className = "", style, children }) {
  return (
    <section
      className={`flex min-w-0 animate-rise flex-col rounded-[16px] border border-line px-[17.6px] py-4 text-ink ${className}`}
      style={{ background: glow(tone), ...style }}
    >
      {children}
    </section>
  );
}

/** Outlined box with a small label above a value. */
export function MiniStat({ label, value, className = "" }) {
  return (
    <div className="min-w-0 flex-1 rounded-[10px] border border-line bg-white px-[11px] py-[9.6px] leading-[1.45]">
      <span className="block truncate text-[11.2px] text-muted">{label}</span>
      <strong className={`block truncate ${className}`}>{value}</strong>
    </div>
  );
}

const STAR = "M12 2l3 7 7 .6-5.300 4.700 1.600 7.200L12 17.700 5.700 21.500l1.600-7.200L2 9.600 9 9z";

/** Five stars, filled to the exact rating (4.6 fills 92%). */
export function Stars({ rating, size = 22.4 }) {
  const value = Math.min(Math.max(Number(rating) || 0, 0), 5);
  const row = (fill) =>
    [0, 1, 2, 3, 4].map((i) => (
      <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <path d={STAR} fill={fill} />
      </svg>
    ));
  return (
    <span
      role="img"
      aria-label={rating ? `${rating} of 5 stars` : "Not rated yet"}
      className="relative block shrink-0"
      style={{ width: size * 5, height: size }}
    >
      <span className="absolute inset-0 flex">{row("#D5DAE7")}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden" style={{ width: `${value * 20}%` }}>
        {row("#F2A51F")}
      </span>
    </span>
  );
}
