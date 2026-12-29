/* eslint-disable react/prop-types */
import IconTile from "../ui/IconTile";

/** Icon tile, title and subtitle, with controls on the right. */
export default function CardHead({ icon, tone = "brand", tileClassName = "", title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <IconTile icon={icon} tone={tone} className={tileClassName} />
        <div className="flex min-w-0 flex-col leading-[1.25]">
          <h2 className="truncate text-[13.5px] font-semibold text-ink">{title}</h2>
          <span className="truncate text-[11.5px] text-muted">{subtitle}</span>
        </div>
      </div>
      {children}
    </div>
  );
}

export const segmentTrack = "seg seg-sm flex items-center bg-surface-track";
export const segmentItem = (active) =>
  `flex h-[23px] cursor-pointer items-center gap-[5px] px-2 text-[11.5px] transition-colors ${
    active ? "bg-white font-semibold text-ink" : "font-medium text-muted hover:text-ink"
  }`;
