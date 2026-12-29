/* eslint-disable react/prop-types */
import { Users2, FolderKanban, Calendar, Home, ArrowUpRight } from "lucide-react";
import IconTile from "../ui/IconTile";
import { useCountUp } from "../ui/KpiCard";

const ACCENT = { green: "#0B7D62", brand: "#3442D9", red: "#D12F49", violet: "#6D45DB" };

// Colour of the three small tiles; neutral when there is nothing to point at.
const TILE = { green: "#08664F", amber: "#8F5200", blue: "#2733C2", red: "#B01732" };

function TopKPICard({ icon, tone, title, value, subtitle, pill, metrics = [], onClick }) {
  const accent = ACCENT[tone];
  const numberRef = useCountUp(value);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className="animate-rise flex min-w-0 cursor-pointer flex-col gap-2.5 rounded-[14px] border border-line bg-white p-[13px] text-ink"
    >
      <div className="flex items-center gap-[9px]">
        <IconTile icon={icon} tone={tone} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{title}</span>
        <ArrowUpRight className="h-[14px] w-[14px] shrink-0 text-muted" strokeWidth={2} aria-hidden="true" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-[3px]">
        <div className="flex items-baseline gap-[7px]">
          <strong ref={numberRef} key={String(value)} className="font-mono text-[29px] font-bold leading-[1.15]">
            {String(value)}
          </strong>
          <span className="text-[11.5px] text-muted">{subtitle}</span>
        </div>
        {pill && (
          <span
            className="whitespace-nowrap rounded-full border px-[9px] py-[2px] text-[10.5px] font-bold"
            style={{ color: accent, borderColor: `${accent}55`, background: `${accent}14` }}
          >
            {pill}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {metrics.map((m) => {
          const color = TILE[m.tone];
          return (
            <div
              key={m.label}
              className="flex min-w-0 flex-col rounded-[8px] border border-line bg-surface px-[7px] py-[5px] 2xl:px-[9px] leading-[1.35]"
              style={color ? { borderColor: `${color}45`, background: `${color}12` } : undefined}
            >
              <strong className="font-mono text-[14.5px] font-bold" style={color ? { color } : undefined}>
                {m.value}
              </strong>
              <span className="truncate text-[10.5px] text-muted">{m.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const share = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}% active` : null);

export default function TopKPIRow({
  dashboardKpis,
  totalProjects,
  activeProjects,
  archivedProjects,
  leaveDesk = {},
  wfhDesk = {},
  onNavigate,
  routePrefix = "/admin",
  employeesRoute = "/admin/employees",
}) {
  const employeesTotal = dashboardKpis?.employees?.total || 375;
  const employeesActive = dashboardKpis?.employees?.active || 365;
  const employeesInactive = dashboardKpis?.employees?.inactive || 9;
  const employeesIdle = dashboardKpis?.employees?.idle || 1;

  const totalProj = totalProjects || 123;
  const activeProj = activeProjects || 74;
  const devProj = dashboardKpis?.projects?.in_development ?? 6;
  const archivedProj = archivedProjects || 49;

  const leaveTotal = dashboardKpis?.leaves?.to_review || leaveDesk.pendingCount || 77;
  const leaveToday = leaveDesk?.timing?.today?.length ?? dashboardKpis?.leaves?.on_leave ?? 3;
  const leavePast = leaveDesk?.timing?.past?.length ?? 52;
  const leaveUpcoming = leaveDesk?.timing?.future?.length ?? 22;

  const wfhTotal = dashboardKpis?.wfh?.to_review || wfhDesk.pendingCount || 98;
  const wfhToday = wfhDesk?.timing?.today?.length ?? dashboardKpis?.wfh?.on_wfh ?? 3;
  const wfhPast = wfhDesk?.timing?.past?.length ?? 90;
  const wfhUpcoming = wfhDesk?.timing?.future?.length ?? 5;

  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(216px,100%),1fr))] [&>*:nth-child(2)]:[animation-delay:60ms] [&>*:nth-child(3)]:[animation-delay:120ms] [&>*:nth-child(4)]:[animation-delay:180ms]">
      <TopKPICard
        icon={Users2}
        tone="green"
        title="Total employees"
        value={employeesTotal}
        subtitle="on roster"
        pill={share(employeesActive, employeesTotal)}
        metrics={[
          { label: "Active", value: employeesActive, tone: "green" },
          { label: "Inactive", value: employeesInactive },
          { label: "Idle", value: employeesIdle, tone: "amber" },
        ]}
        onClick={() => onNavigate(employeesRoute)}
      />
      <TopKPICard
        icon={FolderKanban}
        tone="brand"
        title="Total projects"
        value={totalProj}
        subtitle="all projects"
        pill={share(activeProj, totalProj)}
        metrics={[
          { label: "Active", value: activeProj, tone: "green" },
          { label: "Dev", value: devProj, tone: "blue" },
          { label: "Archived", value: archivedProj },
        ]}
        onClick={() => onNavigate(`${routePrefix}/sub-projects`)}
      />
      <TopKPICard
        icon={Calendar}
        tone="red"
        title="Leave"
        value={leaveTotal}
        subtitle="this month"
        pill={`${leaveTotal} to review`}
        metrics={[
          { label: "Today", value: leaveToday, tone: leaveToday > 0 ? "red" : undefined },
          { label: "Past", value: leavePast },
          { label: "Upcoming", value: leaveUpcoming, tone: "blue" },
        ]}
        onClick={() => onNavigate(`${routePrefix}/leaves`)}
      />
      <TopKPICard
        icon={Home}
        tone="violet"
        title="Work from home"
        value={wfhTotal}
        subtitle="this month"
        pill={`${wfhTotal} to review`}
        metrics={[
          { label: "Today", value: wfhToday, tone: wfhToday > 0 ? "red" : undefined },
          { label: "Past", value: wfhPast },
          { label: "Upcoming", value: wfhUpcoming, tone: "blue" },
        ]}
        onClick={() => onNavigate(`${routePrefix}/leaves?tab=WFH%20Requests`)}
      />
    </div>
  );
}
