/* eslint-disable react/prop-types */
import { BarChart3, CheckCircle2, FileText, PauseCircle, Sun, UserCheck, XCircle } from "lucide-react";
import KpiCard, { KpiColumns, KpiDots, KpiGauge, KpiGrid, KpiRows } from "../ui/KpiCard";

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const Key = ({ color, children }) => (
  <span className="flex items-center gap-[5px]">
    <i className="h-[7px] w-[7px] rounded-sm" style={{ background: color }} />
    {children}
  </span>
);

const Strong = ({ danger = false, children }) => (
  <strong className={`font-bold ${danger ? "text-[#B01732]" : "text-ink"}`}>{children}</strong>
);

/** The four figures above the project list. The archived view has its own three. */
export default function ProjectKpis({
  view,
  metrics,
  counts,
  loading,
  onOpenAnalytics,
  onOpenAllocations,
  onShowActive,
}) {
  const { active: inProgress = 0, development = 0, archived = 0 } = counts;
  const total = metrics.totalProjects;
  const activeTotal = metrics.activeProjects;
  const over = metrics.overburdenedProjects;
  const balanced = metrics.balancedProjects;
  const staffed = over + balanced;
  const inProgressShare = percent(inProgress, inProgress + development);
  const gap = Math.abs(balanced - over);

  return (
    <KpiGrid>
      <KpiCard
        icon={FileText}
        title="Total Projects"
        value={total}
        unit="projects"
        sub="all projects"
        loading={loading}
        onClick={onOpenAnalytics}
        titleHint="Open analytics"
        visual={
          <KpiColumns
            width={21}
            items={[
              { label: "In progress", value: inProgress, color: "#3442D9" },
              { label: "Development", value: development, color: "#F2A51F" },
              { label: "Archived", value: archived, color: "#AEB5CB" },
            ]}
          />
        }
        footer={
          <>
            <Key color="#3442D9">In progress</Key>
            <Key color="#F2A51F">Development</Key>
            <Key color="#AEB5CB">Archived</Key>
          </>
        }
      />

      {view === "archived" ? (
        [
          { title: "On Hold", value: metrics.onHoldProjects, icon: PauseCircle, tone: "amber", sub: "paused" },
          { title: "Completed", value: metrics.completedProjects, icon: CheckCircle2, tone: "green", sub: "delivered" },
          { title: "Cancelled", value: metrics.cancelledProjects, icon: XCircle, tone: "red", sub: "stopped" },
        ].map((card) => (
          <KpiCard
            key={card.title}
            {...card}
            unit={`of ${archived}`}
            loading={loading}
            visual={<KpiGauge percent={percent(card.value, archived)} tone={card.tone} />}
            footer={
              <span>
                <Strong>{percent(card.value, archived)}%</Strong> of archived projects
              </span>
            }
          />
        ))
      ) : (
        <>
          <KpiCard
            icon={UserCheck}
            tone="green"
            title="Active Projects"
            value={activeTotal}
            unit={`of ${total}`}
            sub={`${percent(activeTotal, total)}% of all projects`}
            loading={loading}
            onClick={onShowActive}
            titleHint="Show active projects"
            visual={
              <KpiRows
                rows={[
                  { label: "In progress", value: inProgress, tone: "green" },
                  { label: "Development", value: development, tone: "amber" },
                ]}
              />
            }
            footer={
              <span>
                <Strong>{inProgressShare}%</Strong> in progress,{" "}
                <Strong>{inProgress + development > 0 ? 100 - inProgressShare : 0}%</Strong> in development
              </span>
            }
          />
          <KpiCard
            icon={BarChart3}
            tone="red"
            title="Overburdened"
            value={over}
            danger={over > 0}
            unit={`of ${staffed}`}
            sub="need staffing"
            loading={loading}
            onClick={onOpenAllocations}
            titleHint="Open allocations"
            visual={
              <KpiDots value={over} total={staffed} tone="red" label={`${over} of ${staffed} projects need staffing`} />
            }
            footer={
              <span>
                <Strong danger={over > 0}>{percent(over, staffed)}%</Strong> of projects in progress
              </span>
            }
          />
          <KpiCard
            icon={Sun}
            tone="blue"
            title="Balanced"
            value={balanced}
            unit={`of ${staffed}`}
            sub="well staffed"
            loading={loading}
            onClick={onOpenAllocations}
            titleHint="Open allocations"
            visual={<KpiGauge percent={percent(balanced, staffed)} tone="blue" />}
            footer={
              gap === 0 ? (
                <span>Same as overburdened</span>
              ) : (
                <span>
                  <Strong>
                    {gap} {balanced > over ? "more" : "fewer"}
                  </Strong>{" "}
                  than overburdened
                </span>
              )
            }
          />
        </>
      )}
    </KpiGrid>
  );
}
