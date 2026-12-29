// Colour roles shared by badges, tiles, icon buttons and KPI visuals, so a
// status always looks the same wherever it appears.
export const TONES = {
  brand: {
    solid: "bg-brand text-white",
    soft: "border-indigo-200 bg-indigo-50 text-indigo-700",
    tint: "bg-indigo-50",
    text: "text-indigo-700",
    dot: "bg-brand",
    hex: "#3442D9",
  },
  green: {
    solid: "bg-[#0B7D62] text-white",
    soft: "border-emerald-200 bg-emerald-100 text-emerald-800",
    tint: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-[#0B7D62]",
    hex: "#0B7D62",
  },
  amber: {
    solid: "bg-[#C46A00] text-white",
    soft: "border-amber-200 bg-amber-100 text-[#6B4100]",
    tint: "bg-amber-50",
    text: "text-[#6B4100]",
    dot: "bg-[#F2A51F]",
    hex: "#F2A51F",
  },
  red: {
    solid: "bg-[#D12F49] text-white",
    soft: "border-rose-200 bg-rose-50 text-[#A3142D]",
    tint: "bg-rose-50",
    text: "text-[#A3142D]",
    dot: "bg-[#D12F49]",
    hex: "#D12F49",
  },
  blue: {
    solid: "bg-[#1F6FC0] text-white",
    soft: "border-blue-200 bg-blue-50 text-[#1558A8]",
    tint: "bg-blue-50",
    text: "text-[#1558A8]",
    dot: "bg-[#1F6FC0]",
    hex: "#1F6FC0",
  },
  violet: {
    solid: "bg-[#6D45DB] text-white",
    soft: "border-violet-200 bg-violet-50 text-[#5230B0]",
    tint: "bg-violet-50",
    text: "text-[#5230B0]",
    dot: "bg-[#6D45DB]",
    hex: "#6D45DB",
  },
  neutral: {
    solid: "bg-navy text-white",
    soft: "border-line bg-surface-sunken text-ink",
    tint: "bg-surface-head",
    text: "text-ink",
    dot: "bg-[#7C84A3]",
    hex: "#7C84A3",
  },
};

/** Border and pale fill of a large tile (pills use the stronger `soft`). */
export const tileOf = (name) => {
  const t = toneOf(name);
  return `${t.soft.split(" ").find((c) => c.startsWith("border"))} ${t.tint} ${t.text}`;
};

export const toneOf = (name) => TONES[name] || TONES.neutral;
