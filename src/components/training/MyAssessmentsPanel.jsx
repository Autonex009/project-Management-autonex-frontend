/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ClipboardList, History } from "lucide-react";
import { assessmentApi } from "../../services/api";
import { formatPercent, formatWhen, testState } from "../../utils/myAssessments";
import { Glyph, Pill, RowTile } from "../employee/dashParts";
import { LearnButton, LearnCard, OverduePill, ResultPill, SolidTile, TestButton } from "../employee/learnParts";
import EmptyState from "../ui/EmptyState";
import LoadingSpinner from "../ui/LoadingSpinner";
import Pagination from "../ui/Pagination";
import Tabs from "../ui/Tabs";

/**
 * "My Assessments": the signed-in person's own tests.
 *
 *  - To do:   tests waiting to be taken (start / resume / retake).
 *  - History: every finished attempt with its score.
 *
 * Candidates only ever receive aggregate results from the API (no answer keys, no per-question
 * detail, no proctoring flags), so this screen cannot leak them.
 */

const TYPES = { mcq: "Multiple choice", typing: "Typing" };
const typeName = (type) => TYPES[type] || String(type || "mcq").toUpperCase();
const PAGE_SIZE = 10;

const isPending = (enr) => enr.status === "assigned" || enr.status === "in_progress";
const finishedAttempts = (enr) => (enr.attempts || []).filter((a) => a.status !== "in_progress");
const time = (value) => new Date(value || 0).getTime() || 0;
const hasPassMark = (enr) => enr.test_type !== "typing" && enr.passing_score != null;

const formatDuration = (seconds) => {
  const s = Math.max(0, Math.round(Number(seconds || 0)));
  if (!s) return "-";
  const m = Math.floor(s / 60);
  return [m && `${m} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(" ");
};

/** "7 of 10" for multiple choice, "42 WPM, 96% accuracy" for typing. */
function resultText(attempt) {
  const r = attempt.result_summary || {};
  if (r.net_wpm !== undefined) {
    return `${r.net_wpm} WPM${r.accuracy_percent !== undefined ? `, ${r.accuracy_percent}% accuracy` : ""}`;
  }
  if (r.total_questions) return `${r.correct_count ?? 0} of ${r.total_questions}`;
  if (r.total_marks_possible) return `${r.total_marks_obtained ?? 0} of ${r.total_marks_possible} marks`;
  return "-";
}

function Fact({ icon, tone, value, label }) {
  return (
    <div className="flex flex-[1_1_120px] items-center gap-[9.6px] rounded-[10.4px] border border-line px-3 py-[10.4px]">
      <RowTile icon={icon} tone={tone} size={32} glyph={16} />
      <div className="min-w-0 leading-[1.3]">
        <strong className="block text-[15.2px] font-bold">{value}</strong>
        <span className="text-[11.2px] text-muted">{label}</span>
      </div>
    </div>
  );
}

const STRIP = {
  red: ["border-[#EDA9B4] bg-[#FFF5F6]", "text-[#A3142D]"],
  amber: ["border-[#EBC06A] bg-[#FFFAF0]", "text-[#6B4100]"],
  brand: ["border-brand-line bg-[#F3F5FF]", "text-brand-dark"],
};

/** The line at the bottom of a test: when it is due and what to do about it. */
function dueStrip(enr, state) {
  const due = formatWhen(state.deadline);
  if (state.running) {
    return { tone: "amber", icon: "clock", title: "You already started this test", text: "Resume it before its time runs out." };
  }
  if (state.overdue) {
    return {
      tone: "red",
      icon: "alert",
      title: `The deadline was ${due}`,
      text: "You can no longer start this test. Ask your mentor if you still need to take it.",
    };
  }
  if (state.blocked) {
    return { tone: "red", icon: "alert", title: "You have used all your attempts", text: "Ask your mentor if you need another one." };
  }
  return {
    tone: "brand",
    icon: "cal",
    title: due ? `The deadline is ${due}` : "No deadline",
    text: `Keep ${enr.duration_minutes} minutes free before you start.`,
  };
}

function TodoCard({ enr, delay, onStart }) {
  const state = testState(enr);
  const strip = dueStrip(enr, state);
  const [box, accent] = STRIP[strip.tone];
  return (
    <LearnCard delay={delay}>
      <div className="flex flex-wrap items-center gap-[11.2px] px-[14px] py-4 sm:px-[19.2px]">
        <SolidTile icon="shield" tone="brand" size={38.4} glyph={19.2} />
        <div className="min-w-0 flex-[1_1_200px] leading-[1.45]">
          <h2 className="text-[16px] font-bold tracking-[-.02em]">{enr.assessment_title}</h2>
          <span className="text-[12px] text-muted">{typeName(enr.test_type)} test</span>
        </div>
        <Pill tone={state.running ? "amber" : "brand"}>{state.running ? "In progress" : "Assigned"}</Pill>
        {state.overdue && <OverduePill />}
      </div>
      <div className="flex flex-wrap gap-[8.8px] px-[14px] pb-4 sm:px-[19.2px]">
        <Fact icon="clock" tone="brand" value={`${enr.duration_minutes} min`} label="Time limit" />
        {enr.question_count ? <Fact icon="list" tone="violet" value={enr.question_count} label="Questions" /> : null}
        {hasPassMark(enr) && <Fact icon="target" tone="green" value={formatPercent(enr.passing_score)} label="Pass mark" />}
        <Fact icon="retry" tone="amber" value={`${state.left} of ${state.total}`} label="Attempts left" />
      </div>
      <div className={`flex flex-wrap items-center gap-x-[12.8px] gap-y-[9.6px] border-t px-[14px] py-[12.8px] sm:px-[19.2px] ${box}`}>
        <Glyph name={strip.icon} size={17.6} className={accent} />
        <div className="min-w-0 flex-[1_1_200px] text-[12.8px] leading-[1.5]">
          <strong className={`font-bold ${accent}`}>{strip.title}</strong>
          <span className="block text-[12px] text-muted">{strip.text}</span>
        </div>
        <TestButton state={state} title={enr.assessment_title} onClick={onStart} />
      </div>
    </LearnCard>
  );
}

const TH = "whitespace-nowrap border-b border-line-soft bg-surface-head px-[9.6px] py-[7.2px] text-left text-[10.4px] font-semibold first:pl-5 last:pr-5";
const TD = "border-b border-line-soft px-[9.6px] py-[7.2px] text-left font-normal first:pl-5 last:pr-5 group-hover:bg-[#FAFAFE]";

function ScoreBar({ score, passMark, passed }) {
  if (score == null) return <span className="text-muted">Waiting for the result</span>;
  const width = Math.min(100, Math.max(0, Number(score)));
  return (
    <div className="flex items-center gap-[11.2px]">
      <strong className="min-w-8 text-[12.8px]">{formatPercent(score)}</strong>
      <span aria-hidden="true" className="relative h-2 max-w-[208px] flex-1 rounded-[7px] bg-[#E6E9F2]">
        <i
          className={`absolute inset-y-0 left-0 origin-left animate-grow-x rounded-[7px] ${passed ? "bg-[#0B7D62]" : "bg-[#D12F49]"}`}
          style={{ width: `${width}%` }}
        />
        {passMark != null && (
          <i className="absolute -inset-y-1 w-[1.6px] bg-ink" style={{ left: `${passMark}%` }} />
        )}
      </span>
    </div>
  );
}

function HistoryCard({ enr, delay, onStart }) {
  const [page, setPage] = useState(1);
  const attempts = useMemo(
    () => [...finishedAttempts(enr)].sort((a, b) => b.attempt_number - a.attempt_number),
    [enr]
  );
  const state = testState(enr);
  const typing = enr.test_type === "typing";
  const passMark = hasPassMark(enr) ? Number(enr.passing_score) : null;
  const facts = [
    typeName(enr.test_type),
    passMark != null && `pass mark ${formatPercent(passMark)}`,
    `${state.used || attempts.length} of ${state.total} ${state.total === 1 ? "attempt" : "attempts"} used`,
  ];
  return (
    <LearnCard delay={delay}>
      <div className="flex flex-wrap items-center gap-x-[14.4px] gap-y-[11.2px] border-b border-line px-[14px] py-4 sm:px-[19.2px]">
        <SolidTile icon="shield" tone="brand" size={38.4} glyph={19.2} />
        <div className="min-w-0 flex-[1_1_200px] leading-[1.45]">
          <h2 className="text-[16px] font-bold tracking-[-.02em]">{enr.assessment_title}</h2>
          <span className="text-[12px] text-muted">{facts.filter(Boolean).join(", ")}</span>
        </div>
        {enr.best_score != null && (
          <div className="text-right leading-[1.25]">
            <strong className="text-[21.6px] font-bold tracking-[-.03em]">{formatPercent(enr.best_score)}</strong>
            <span className="block text-[11.2px] text-muted">Best score</span>
          </div>
        )}
        {state.passed || enr.status === "failed" ? (
          <ResultPill passed={state.passed} />
        ) : (
          <Pill tone="amber">{state.running ? "In progress" : "Not finished"}</Pill>
        )}
        {state.action && <TestButton state={state} title={enr.assessment_title} onClick={onStart} />}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[12px]">
          <thead>
            <tr>
              <th scope="col" className={`${TH} w-[14%]`}>Attempt</th>
              <th scope="col" className={`${TH} w-[20%]`}>Taken on</th>
              <th scope="col" className={`${TH} w-[11%]`}>Time used</th>
              <th scope="col" className={`${TH} ${typing ? "w-[17%]" : "w-[11%]"}`}>{typing ? "Speed" : "Correct"}</th>
              <th scope="col" className={TH}>
                {passMark != null ? `Score, line shows the ${formatPercent(passMark)} pass mark` : "Score"}
              </th>
              <th scope="col" className={`${TH} w-[13%]`}>Result</th>
            </tr>
          </thead>
          <tbody>
            {attempts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((att) => (
              <tr key={att.id} className="group">
                <th scope="row" className={TD}>
                  <strong className="text-[12.8px] font-semibold">Attempt {att.attempt_number}</strong>
                </th>
                <td className={TD}>{formatWhen(att.submitted_at) || "-"}</td>
                <td className={TD}>
                  {formatDuration(att.time_spent_seconds)}
                  {att.result_summary?.auto_submitted && (
                    <span className="block text-[11.2px] text-muted">Time ran out</span>
                  )}
                </td>
                <td className={TD}>{resultText(att)}</td>
                <td className={TD}>
                  <ScoreBar score={att.score} passMark={passMark} passed={att.passed} />
                </td>
                <td className={TD}>
                  {att.passed == null ? <Pill>Pending</Pill> : <ResultPill passed={att.passed} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={attempts.length} onChange={setPage} />
    </LearnCard>
  );
}

export default function MyAssessmentsPanel() {
  const navigate = useNavigate();
  const [view, setView] = useState("todo");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["myEnrollments"],
    queryFn: assessmentApi.getMyEnrollments,
    staleTime: 30 * 1000,
  });

  const enrollments = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const todo = useMemo(() => {
    const due = (e) => time(e.deadline) || Number.MAX_SAFE_INTEGER;
    return enrollments.filter(isPending).sort((a, b) => due(a) - due(b));
  }, [enrollments]);

  const history = useMemo(() => {
    const last = (e) => Math.max(0, ...finishedAttempts(e).map((a) => time(a.submitted_at)));
    return enrollments.filter((e) => finishedAttempts(e).length > 0).sort((a, b) => last(b) - last(a));
  }, [enrollments]);

  const list = view === "todo" ? todo : history;
  const Item = view === "todo" ? TodoCard : HistoryCard;
  const count = (label, rows) => (data ? `${label}, ${rows.length}` : label);

  return (
    <div className="flex flex-col gap-[12.8px]">
      <Tabs
        label="My assessments"
        items={[
          { key: "todo", label: count("To do", todo), icon: ClipboardList },
          { key: "history", label: count("History", history), icon: History },
        ]}
        value={view}
        onChange={setView}
      />

      {isLoading ? (
        <div className="flex justify-center py-16">
          <LoadingSpinner size="md" text="Loading your assessments..." />
        </div>
      ) : isError ? (
        <LearnCard>
          <EmptyState
            icon={ClipboardList}
            tone="red"
            title="Could not load your assessments"
            description="Check your connection and try again."
            action={<LearnButton kind="plain" icon="retry" onClick={() => refetch()}>Try again</LearnButton>}
          />
        </LearnCard>
      ) : list.length === 0 ? (
        <LearnCard key={view}>
          {view === "todo" ? (
            <EmptyState
              icon={ClipboardList}
              title="Nothing to take right now"
              description="Tests assigned to you will show up here with their deadline."
            />
          ) : (
            <EmptyState
              icon={History}
              title="No results yet"
              description="Once you finish a test, your score will show up here."
            />
          )}
        </LearnCard>
      ) : (
        <div key={view} className="flex flex-col gap-[11.2px]">
          {list.map((enr, i) => (
            <Item
              key={enr.enrollment_id}
              enr={enr}
              delay={Math.min(i, 6) * 0.06}
              onStart={() => navigate(`/assessments/${enr.enrollment_id}/take`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
