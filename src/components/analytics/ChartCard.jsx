/* eslint-disable react/prop-types */
import IconTile from "../ui/IconTile";
import { tickIndexes } from "../../utils/chartMath";

/** White analytics card: a title with a subtitle, or an icon tile with a title. */
export default function ChartCard({ icon, title, subtitle, aside, className = "", children, ...props }) {
  return (
    <section
      className={`animate-rise flex min-w-0 flex-col gap-[14px] rounded-[14px] border border-line bg-white px-[18px] py-4 text-[11.5px] text-ink ${className}`}
      {...props}
    >
      <div className={`flex flex-wrap justify-between gap-x-[11px] gap-y-1.5 ${icon ? "items-center" : "items-start"}`}>
        {icon ? (
          <div className="flex min-w-0 items-center gap-2">
            <IconTile icon={icon} />
            <h2 className="truncate text-[13.5px] font-semibold">{title}</h2>
          </div>
        ) : (
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold leading-[1.35]">{title}</h2>
            <p className="text-[12px] text-muted">{subtitle}</p>
          </div>
        )}
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Tinted one-line takeaway at the bottom of a card. */
export function ChartNote({ children, className = "" }) {
  return (
    <p className={`rounded-[8px] border border-line bg-surface px-3 py-2 text-muted [&_strong]:font-bold [&_strong]:text-ink ${className}`}>
      {children}
    </p>
  );
}

export function ChartEmpty({ children }) {
  return <p className="grid min-h-[190px] flex-1 place-items-center text-center text-[12px] text-muted">{children}</p>;
}

/** Hour labels on the left, dates underneath, the plot in between. */
export function ChartFrame({ axis, labels, height, centered = false, children }) {
  const last = Math.max(1, labels.length - 1);
  const place = (i) => {
    if (labels.length === 1) return { left: "50%", transform: "translateX(-50%)" };
    if (i === 0) return { left: 0 };
    if (i === labels.length - 1) return { right: 0 };
    return { left: `${centered ? ((i + 0.5) / labels.length) * 100 : (i / last) * 100}%`, transform: "translateX(-50%)" };
  };
  return (
    <div className="flex gap-2.5 text-muted">
      <div aria-hidden="true" className="flex min-w-[22px] flex-col justify-between text-right leading-[0]" style={{ height }}>
        {Array.from({ length: axis.count + 1 }, (_, i) => (
          <span key={i}>{oneTidy(axis.top - i * axis.step)}h</span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {children}
        <div className="relative h-[17px]">
          {tickIndexes(labels.length).map((i) => (
            <span key={i} className="absolute whitespace-nowrap" style={place(i)}>
              {labels[i]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const oneTidy = (n) => Number(n.toFixed(2)).toLocaleString("en-IN");
