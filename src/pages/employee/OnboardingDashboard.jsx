/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { GraduationCap } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import Spinner from "../../components/ui/LoadingSpinner";
import { useCountUp } from "../../components/ui/KpiCard";
import { Pill, RowTile } from "../../components/employee/dashParts";
import {
  Blocks,
  LearnButton,
  LearnCard,
  LearnHead,
  OverduePill,
  ResultPill,
  SolidTile,
  StepDot,
  TestButton,
} from "../../components/employee/learnParts";
import { assessmentApi, onboardingApi } from "../../services/api";
import { formatPercent, testState } from "../../utils/myAssessments";

const clampPercent = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));

/** done, current (can be opened) or locked: a module opens when the one before it is finished. */
function withStates(modules) {
  const done = modules.map((m) => clampPercent(m.progress) === 100 || m.status === "completed");
  return modules.map((m, i) => ({
    ...m,
    number: m.order || i + 1,
    percent: done[i] ? 100 : clampPercent(m.progress),
    state: done[i] ? "done" : i === 0 || done[i - 1] ? "current" : "locked",
  }));
}

function initials(name) {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function StatBox({ icon, tone, title, value, unit, footer, delay, children }) {
  const ref = useCountUp(value);
  return (
    <LearnCard delay={delay} className="flex flex-[1_1_240px] flex-col">
      <div className="flex-1 px-4 pb-[12.8px] pt-[13.6px]">
        <div className="flex items-center gap-[8.8px]">
          <SolidTile icon={icon} tone={tone} size={28.8} glyph={14.4} />
          <strong className="text-[13.6px] font-semibold">{title}</strong>
        </div>
        <div className="mt-[11.2px] flex min-h-[35.2px] items-center gap-[14.4px]">
          <span className="whitespace-nowrap">
            <strong ref={ref} className="text-[28.8px] font-bold leading-[1.15] tracking-[-.03em]">
              {value}
            </strong>
            {unit && <span className="ml-[6.4px] text-[12.8px] text-muted">{unit}</span>}
          </span>
          {children}
        </div>
      </div>
      <div className="truncate border-t border-line bg-[#F7F8FB] px-4 py-2 text-[12px] text-muted">{footer}</div>
    </LearnCard>
  );
}

function ModuleRow({ module, last, nextDone, onOpen }) {
  const { state, percent, number } = module;
  const locked = state === "locked";
  const started = state === "current" && percent > 0;
  const label = state === "done" ? "Completed" : started ? `In progress, ${percent}%` : "Up next";
  return (
    <li
      className={`relative flex min-h-[59.2px] flex-wrap items-center gap-x-[14.4px] gap-y-2 px-[14px] py-[9.6px] sm:px-[19.2px] ${
        state === "current" ? "bg-[#F3F5FF]" : ""
      }`}
    >
      {!last && (
        <i
          aria-hidden="true"
          className={`absolute bottom-[-13.6px] left-[28.8px] top-[45.6px] w-[2.4px] sm:left-[34px] ${
            state === "done" && nextDone ? "bg-[#8FCDB6]" : "bg-line"
          }`}
        />
      )}
      <StepDot state={state} number={number} />
      <div className={`min-w-0 flex-[1_1_200px] leading-[1.45] ${locked ? "text-[#5D657F]" : "text-muted"}`}>
        <strong className={`text-[13.6px] font-semibold ${locked ? "" : "text-ink"}`}>{module.title}</strong>
        <span className="ml-2 whitespace-nowrap text-[11.2px] text-[#5D657F]">Module {number}</span>
        {module.description && <span className="line-clamp-2 text-[12px]">{module.description}</span>}
      </div>
      {locked ? (
        <span className="w-[92.8px] text-center text-[12px] font-semibold text-[#5D657F]">Locked</span>
      ) : (
        <div className="relative ml-auto flex items-center gap-[14.4px]">
          <span className={`text-[12px] font-semibold ${state === "done" ? "text-[#075A44]" : "text-brand-dark"}`}>
            {label}
          </span>
          <LearnButton
            kind={state === "done" ? "plain" : "primary"}
            icon={state === "done" ? undefined : "play"}
            trailing={state === "done" ? "next" : undefined}
            className="!h-[33.6px] w-[92.8px] !px-0"
            onClick={onOpen}
            aria-label={`${state === "done" ? "Review" : started ? "Continue" : "Start"}, ${module.title}`}
          >
            {state === "done" ? "Review" : started ? "Continue" : "Start"}
          </LearnButton>
        </div>
      )}
    </li>
  );
}

function AssessmentRow({ enr, last, onOpen }) {
  const state = testState(enr);
  const due =
    state.deadline && !state.passed
      ? `${state.overdue ? "was due" : "due"} ${format(state.deadline, "d MMM yyyy")}`
      : null;
  const facts = [
    `${enr.duration_minutes} min`,
    `${state.used} of ${state.total} attempts used`,
    enr.best_score != null && `best score ${formatPercent(enr.best_score)}`,
    due,
  ];
  return (
    <li
      className={`flex flex-wrap items-center gap-x-[12.8px] gap-y-[9.6px] px-[14px] py-[12.8px] sm:px-[19.2px] ${
        last ? "" : "border-b border-line-faint"
      }`}
    >
      <RowTile icon="shield" tone="violet" />
      <div className="min-w-0 flex-[1_1_200px] leading-[1.5]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <strong className="text-[13.6px] font-semibold">{enr.assessment_title}</strong>
          <Pill tone="brand">{enr.test_type === "typing" ? "Typing" : (enr.test_type || "mcq").toUpperCase()}</Pill>
        </div>
        <span className="text-[12px] text-muted">{facts.filter(Boolean).join(", ")}</span>
      </div>
      {state.passed || enr.status === "failed" ? (
        <ResultPill passed={state.passed} failLabel="Failed" />
      ) : state.running ? (
        <Pill tone="amber">In progress</Pill>
      ) : state.overdue ? (
        <OverduePill />
      ) : (
        <Pill tone="brand">Assigned</Pill>
      )}
      <TestButton state={state} title={enr.assessment_title} onClick={onOpen} />
    </li>
  );
}

const OnboardingDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [modules, setModules] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userId = user.id;
  const basePath = location.pathname.startsWith("/pm") ? "/pm/onboarding" : "/employee/onboarding";

  const load = useCallback(() => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    Promise.allSettled([onboardingApi.getCandidateDashboard(userId), assessmentApi.getMyEnrollments()])
      .then(([dashRes, asmRes]) => {
        if (dashRes.status === "fulfilled") {
          setModules(withStates(dashRes.value.modules || []));
          setStats(dashRes.value.stats || {});
        } else {
          console.error("Failed to fetch onboarding dashboard:", dashRes.reason);
          setError("Could not load your onboarding modules");
        }
        if (asmRes.status === "fulfilled" && Array.isArray(asmRes.value)) {
          setAssessments(asmRes.value);
        }
      })
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(load, [load]);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Spinner size="md" text="Loading your onboarding..." />
      </div>
    );
  }

  if (error) {
    return (
      <LearnCard>
        <EmptyState
          icon={GraduationCap}
          tone="red"
          title={error}
          description="Check your connection and try again."
          action={<LearnButton kind="plain" icon="retry" onClick={load}>Try again</LearnButton>}
        />
      </LearnCard>
    );
  }

  const mentor = stats.mentorName && stats.mentorName !== "Unassigned" ? stats.mentorName : null;
  const completed = modules.filter((m) => m.state === "done").length;
  const nextModule = modules.find((m) => m.state === "current");
  const passedTests = assessments.filter((a) => a.status === "passed").length;
  const passedText = `${passedTests} of ${assessments.length}`;

  return (
    <div className="flex flex-col gap-[12.8px]">
      <LearnCard>
        <div className="flex flex-wrap items-center justify-between gap-[12.8px] px-[14px] py-4 sm:px-[19.2px]">
          <div className="leading-[1.45]">
            <h2 className="text-[20px] font-bold tracking-[-.03em]">
              Welcome, {user.name ? user.name.split(" ")[0] : "there"}
            </h2>
            <span className="text-[12.8px] text-muted">Complete your required courses to get certified</span>
          </div>
          <div className="flex items-center gap-[10.4px] rounded-[11px] border border-line py-[7.2px] pl-2 pr-4">
            {mentor ? (
              <span
                aria-hidden="true"
                className="grid h-[36.8px] w-[36.8px] place-items-center rounded-full bg-[#F1EBFE] text-[12.8px] font-bold text-[#5230B0]"
              >
                {initials(mentor)}
              </span>
            ) : (
              <RowTile icon="user" tone="violet" />
            )}
            <div className="leading-[1.4]">
              <strong className="block text-[12.8px] font-semibold">{mentor || "Not assigned yet"}</strong>
              <span className="text-[12px] text-muted">Primary mentor</span>
            </div>
          </div>
        </div>
      </LearnCard>

      <div className="flex flex-wrap gap-[11.2px]">
        <StatBox
          icon="trend"
          tone="green"
          title="Total progress"
          value={`${clampPercent(stats.overallProgress)}%`}
          footer={modules.length ? "Each block is one module" : "No modules yet"}
          delay={0.22}
        >
          {modules.length > 0 && <Blocks done={completed} total={modules.length} />}
        </StatBox>
        <StatBox
          icon="book"
          tone="brand"
          title="Modules completed"
          value={String(completed)}
          unit={`of ${modules.length}`}
          footer={
            nextModule ? `Next is ${nextModule.title}` : modules.length ? "You finished every module" : "No modules yet"
          }
          delay={0.28}
        />
        <StatBox
          icon="shield"
          tone="amber"
          title="Assessment average"
          value={String(clampPercent(stats.avgQuizScore))}
          unit="%"
          footer={assessments.length ? `${passedText} assessments passed` : "No assessments assigned"}
          delay={0.34}
        />
      </div>

      <LearnCard delay={0.4}>
        <LearnHead
          icon="cap"
          tone="brand"
          title="Your learning path"
          subtitle="Finish a module to unlock the next one"
        >
          <Pill tone="brand">Phase 1</Pill>
        </LearnHead>
        {modules.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No modules yet"
            description="Your modules will show up here once they are published."
          />
        ) : (
          <ol className="py-[6.4px]">
            {modules.map((m, i) => (
              <ModuleRow
                key={m.id}
                module={m}
                last={i === modules.length - 1}
                nextDone={modules[i + 1]?.state === "done"}
                onOpen={() => navigate(`${basePath}/${m.id}`)}
              />
            ))}
          </ol>
        )}
      </LearnCard>

      {assessments.length > 0 && (
        <LearnCard delay={0.46}>
          <LearnHead
            icon="shield"
            tone="violet"
            title="Assigned assessments"
            subtitle="Proctored skill and onboarding tests for your cohorts"
          >
            <Pill>{passedText} passed</Pill>
          </LearnHead>
          <ul>
            {assessments.map((enr, i) => (
              <AssessmentRow
                key={enr.enrollment_id}
                enr={enr}
                last={i === assessments.length - 1}
                onOpen={() => navigate(`/assessments/${enr.enrollment_id}/take`)}
              />
            ))}
          </ul>
        </LearnCard>
      )}
    </div>
  );
};

export default OnboardingDashboard;
