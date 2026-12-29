/* eslint-disable react/prop-types */
import { useMemo } from "react";
import { Award, Users } from "lucide-react";
import UserAvatar from "../ui/UserAvatar";
import ChartCard, { ChartEmpty, ChartNote } from "./ChartCard";
import { formatDisplayName } from "../../utils/displayName";
import { oneDecimal } from "../../utils/chartMath";

const ANNOTATOR = "#F2A51F";
const REVIEWER = "#3442D9";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const balance = (annotators, reviewers) => {
  if (!annotators && !reviewers) return <>Nobody logged hours in this period</>;
  if (!reviewers) return <>No reviewers active in this period</>;
  if (!annotators) return <>No annotators active in this period</>;
  return reviewers >= annotators ? (
    <>
      <strong>{plural(oneDecimal(reviewers / annotators), "reviewer")}</strong> for every annotator
    </>
  ) : (
    <>
      <strong>{plural(oneDecimal(annotators / reviewers), "annotator")}</strong> for every reviewer
    </>
  );
};

const RoleRow = ({ color, className, label, count, percent }) => (
  <div className={`flex items-center gap-[7px] rounded-[8px] px-2.5 py-[7px] ${className}`}>
    <i className="h-2 w-2 rounded-sm" style={{ background: color }} />
    <span className="flex-1">{label}</span>
    <strong className="text-[13.5px] font-bold leading-[1.3]">{count}</strong>
    <span className="w-[29px] text-right text-muted">{percent}%</span>
  </div>
);

/** All projects: annotators against reviewers. One project: its top three contributors. */
const WorkforceRoleInsightCard = ({ isGlobal = true, kpis = {}, annotators = [], projects = [] }) => {
  // Global Mode Calculations: Staffing role balance & ratios
  const globalData = useMemo(() => {
    if (!isGlobal) return null;

    let totalAnnotators =
      kpis?.active_annotators ||
      kpis?.annotator_only ||
      kpis?.autonex_annotator_only ||
      0;
    let totalReviewers =
      kpis?.active_reviewers ||
      kpis?.reviewer_only ||
      kpis?.autonex_reviewer_only ||
      0;

    // Aggregate explicit assigned system role counts across projects if global kpis is empty
    if (totalAnnotators === 0 && totalReviewers === 0 && projects && projects.length > 0) {
      projects.forEach((p) => {
        totalAnnotators += p.autonex_annotator_only || p.annotator_only || 0;
        totalReviewers += p.autonex_reviewer_only || p.reviewer_only || 0;
      });
    }

    const totalTeam = totalAnnotators + totalReviewers;
    const annotatorPct = totalTeam > 0 ? Math.round((totalAnnotators / totalTeam) * 100) : 0;
    const reviewerPct = totalTeam > 0 ? 100 - annotatorPct : 0;

    return {
      totalTeam,
      totalAnnotators,
      totalReviewers,
      annotatorPct,
      reviewerPct,
    };
  }, [isGlobal, kpis, projects]);

  // Project Mode Calculations: Top contributors & output concentration
  const projectData = useMemo(() => {
    if (isGlobal || !annotators || annotators.length === 0) return null;

    const sorted = [...annotators].sort((a, b) => (b.total_hours || 0) - (a.total_hours || 0));
    const totalProjectHours = sorted.reduce((sum, a) => sum + (a.total_hours || 0), 0);
    const top3 = sorted.slice(0, 3);
    const top3Hours = top3.reduce((sum, a) => sum + (a.total_hours || 0), 0);

    const concentrationPct = totalProjectHours > 0 ? Math.round((top3Hours / totalProjectHours) * 100) : 0;

    return {
      totalMembers: sorted.length,
      top3,
      totalProjectHours,
      concentrationPct,
    };
  }, [isGlobal, annotators]);

  if (isGlobal) {
    const { totalTeam, totalAnnotators, totalReviewers, annotatorPct, reviewerPct } = globalData;
    return (
      <ChartCard icon={Users} title="Staffing and roles">
        <div className="flex flex-1 items-center justify-center">
          <div className="relative h-[106px] w-[106px]">
            <svg
              viewBox="0 0 80 80"
              fill="none"
              strokeWidth="10"
              role="img"
              aria-label={`${plural(totalAnnotators, "annotator")}, ${plural(totalReviewers, "reviewer")}`}
              className="h-full w-full -rotate-90"
            >
              <circle cx="40" cy="40" r="32" stroke="#E0E4EF" />
              {totalAnnotators > 0 && (
                <circle cx="40" cy="40" r="32" pathLength={totalTeam} stroke={ANNOTATOR} strokeDasharray={`${totalAnnotators} ${totalReviewers}`} />
              )}
              {totalReviewers > 0 && (
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  pathLength={totalTeam}
                  stroke={REVIEWER}
                  strokeDasharray={`${totalReviewers} ${totalAnnotators}`}
                  strokeDashoffset={-totalAnnotators}
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-[1.1]">
              <strong className="text-[21px] font-bold">{totalTeam}</strong>
              <span className="text-muted">people</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <RoleRow color={ANNOTATOR} className="bg-amber-50" label="Annotators" count={totalAnnotators} percent={annotatorPct} />
          <RoleRow color={REVIEWER} className="bg-brand-soft" label="Reviewers" count={totalReviewers} percent={reviewerPct} />
        </div>
        <ChartNote>{balance(totalAnnotators, totalReviewers)}</ChartNote>
      </ChartCard>
    );
  }

  if (!projectData || projectData.top3.length === 0) {
    return (
      <ChartCard icon={Award} title="Top contributors">
        <ChartEmpty>Nobody logged hours on this project in this period</ChartEmpty>
      </ChartCard>
    );
  }

  const { top3, totalProjectHours, concentrationPct, totalMembers } = projectData;

  return (
    <ChartCard icon={Award} title="Top contributors">
      <ol className="flex flex-1 flex-col justify-center gap-1.5">
        {top3.map((member, i) => {
          const name =
            formatDisplayName(member.employee_name) || member.employee_name || member.user_email?.split("@")[0] || "Unknown";
          const share = totalProjectHours > 0 ? (member.total_hours / totalProjectHours) * 100 : 0;
          return (
            <li key={member.user_email || i} className="flex flex-col gap-1.5 rounded-[9px] border border-line px-2.5 py-2">
              <div className="flex items-center gap-2">
                <UserAvatar src={member.avatar_url} name={name} size="sm" />
                <div className="min-w-0 flex-1 leading-[1.35]">
                  <p className="truncate text-[12px] font-semibold" title={name}>
                    {name}
                  </p>
                  <p className="truncate text-[10.5px] capitalize text-muted">{(member.role || "Annotator").toLowerCase()}</p>
                </div>
                <div className="text-right leading-[1.35]">
                  <strong className="text-[12px] font-bold">{oneDecimal(member.total_hours)}h</strong>
                  <p className="text-[10.5px] text-muted">{Math.round(share)}%</p>
                </div>
              </div>
              <span aria-hidden="true" className="h-[5px] rounded-full bg-[#E0E4EF]">
                <i className="block h-[5px] rounded-full bg-brand" style={{ width: `${share}%` }} />
              </span>
            </li>
          );
        })}
      </ol>
      <ChartNote>
        <strong>{concentrationPct}%</strong> of hours come from the top {top3.length} of {plural(totalMembers, "person").replace("persons", "people")}
      </ChartNote>
    </ChartCard>
  );
};

export default WorkforceRoleInsightCard;
