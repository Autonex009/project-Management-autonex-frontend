/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import ChartCard, { ChartEmpty } from "./ChartCard";
import { oneDecimal } from "../../utils/chartMath";

const TITLE = "Top 5 projects by hours";
const SUBTITLE = "Ranked by logged platform hours";
const COLORS = ["#3442D9", "#8C98F7", "#0B7D62", "#F2A51F", "#6D45DB"];
const RADIUS = 88;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 3;

/** Donut and ranked list. Pointing at a project shows its share; a click opens it. */
const ProjectVelocityBarChart = ({ data = [], onSelectProject }) => {
  const [activeId, setActiveId] = useState(null);

  const { top, total } = useMemo(() => {
    const sum = data.reduce((acc, p) => acc + (p.autonex_platform_hours || 0), 0);
    let start = 0;
    const ranked = [...data]
      .sort((a, b) => (b.autonex_platform_hours || 0) - (a.autonex_platform_hours || 0))
      .slice(0, 5)
      .map((p, i) => {
        const hours = p.autonex_platform_hours || 0;
        const share = sum > 0 ? hours / sum : 0;
        const row = { id: p.project_id, name: p.name, hours: oneDecimal(hours), share, start, color: COLORS[i] };
        start += share;
        return row;
      });
    return { top: ranked, total: sum };
  }, [data]);

  if (!top.length) {
    return (
      <ChartCard title={TITLE} subtitle={SUBTITLE}>
        <ChartEmpty>No projects to show</ChartEmpty>
      </ChartCard>
    );
  }

  const logged = top.filter((p) => p.hours > 0);
  const active = top.find((p) => p.id === activeId);

  return (
    <ChartCard
      title={TITLE}
      subtitle={SUBTITLE}
      aside={
        <span className="rounded-full border border-brand-line bg-brand-soft px-2.5 py-[3px] font-semibold text-brand-dark">
          {logged.length} of {top.length} logged hours
        </span>
      }
    >
      <div className="flex flex-1 flex-wrap items-center justify-center gap-x-[27px] gap-y-[18px]">
        <div className="relative h-[168px] w-[168px] shrink-0">
          <svg
            viewBox="0 0 210 210"
            fill="none"
            strokeWidth="30"
            role="img"
            aria-label={logged.map((p) => `${p.name} ${Math.round(p.share * 100)} percent`).join(", ") || "No hours logged"}
            className="h-full w-full -rotate-90"
          >
            <circle cx="105" cy="105" r={RADIUS} stroke="#E0E4EF" />
            {logged.map((p) => {
              const gap = logged.length > 1 ? GAP : 0;
              const arc = Math.max(1, p.share * LENGTH - gap);
              return (
                <g key={p.id} className="cursor-pointer" onMouseEnter={() => setActiveId(p.id)} onMouseLeave={() => setActiveId(null)} onClick={() => onSelectProject?.(p.id)}>
                  {gap > 0 && <circle cx="105" cy="105" r={RADIUS} stroke="#fff" strokeWidth="31" strokeDasharray={`${p.share * LENGTH} ${LENGTH}`} strokeDashoffset={-p.start * LENGTH} />}
                  <circle
                    cx="105"
                    cy="105"
                    r={RADIUS}
                    stroke={p.color}
                    strokeDasharray={`${arc} ${LENGTH}`}
                    strokeDashoffset={-(p.start * LENGTH + gap / 2)}
                    opacity={active && active.id !== p.id ? 0.35 : 1}
                    className="transition-opacity"
                  />
                </g>
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-[1.25]">
            <strong className="text-[24px] font-bold tracking-[-0.02em]">
              {active ? `${Math.round(active.share * 100)}%` : `${Math.round(total).toLocaleString("en-IN")}h`}
            </strong>
            <span className="text-muted">{active ? "of all hours" : "total logged"}</span>
          </div>
        </div>

        <ul className="flex min-w-0 flex-[1_1_240px] flex-col gap-1.5">
          {top.map((p) => (
            <li key={p.id ?? p.name}>
              <button
                type="button"
                title={`Show ${p.name}`}
                onMouseEnter={() => setActiveId(p.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => onSelectProject?.(p.id)}
                className={`flex w-full cursor-pointer flex-col gap-[5px] rounded-[9px] border px-[11px] py-[7px] text-left text-[12px] transition-colors hover:border-brand ${
                  p.hours > 0 ? "border-line bg-white text-ink" : "border-line-faint bg-surface text-muted"
                }`}
              >
                <span className="flex w-full items-center gap-2">
                  <i className="h-[9px] w-[9px] shrink-0 rounded-[3px]" style={{ background: p.hours > 0 ? p.color : "#B8BED2" }} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                  <strong className="font-bold">{p.hours.toLocaleString("en-IN")}h</strong>
                </span>
                {p.hours > 0 && (
                  <span aria-hidden="true" className="h-[5px] w-full rounded-full bg-[#E0E4EF]">
                    <i className="block h-[5px] rounded-full" style={{ width: `${p.share * 100}%`, background: p.color }} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
};

export default ProjectVelocityBarChart;
