import React, { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { allocationApi, subProjectApi, perfEvalApi, authApi } from "../../services/api";
import { usesLegacySelfEval } from "../../utils/roleAccess";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  GraduationCap,
  History as HistoryIcon,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Star,
  Target,
  TrendingUp,
  User,
  UserCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import StarRating, {
  currentPeriod,
  formatPeriod,
  shiftPeriod,
} from "../../components/perf/StarRating";
import {
  PERF_PARAMETERS,
  LEGACY_PERF_PARAMETERS,
  averageOf,
  weightedAverageOf,
} from "../../components/perf/perfParams";
import { MonthStepper } from "../../components/perf/perfTableCells";
import EvaluationDetail from "../../components/perf/EvaluationDetail";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Tabs from "../../components/ui/Tabs";
import KpiCard, { KpiGrid } from "../../components/ui/KpiCard";
import Badge from "../../components/ui/Badge";
import IconTile from "../../components/ui/IconTile";
import { format, parseISO } from "date-fns";

const getISTDate = () => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
  };
};

const PARAM_VISUALS = {
  "Productivity": { icon: TrendingUp, tone: "brand" },
  "Accuracy & Quality": { icon: Target, tone: "green" },
  "Diligence": { icon: RefreshCw, tone: "blue" },
  "Professional Discipline": { icon: Clock, tone: "amber" },
  "Knowledge & Understanding": { icon: GraduationCap, tone: "violet" },
  "Learning & Application": { icon: BookOpen, tone: "brand" },
  "Communication & Engagement": { icon: MessageSquare, tone: "green" },
};

const RATING_LABELS = {
  1: "Needs improvement",
  2: "Below expectations",
  3: "Good",
  4: "Very good",
  5: "Excellent",
};

const StarsDisplay = ({ value = 0, size = 14 }) => {
  const rounded = Math.round(Number(value) || 0);
  return (
    <div className="inline-flex items-center gap-0.5 shrink-0">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          style={{ width: size, height: size }}
          className={
            n <= rounded
              ? "text-[#F2A51F] fill-[#F2A51F]"
              : "text-line-soft fill-surface-head"
          }
        />
      ))}
    </div>
  );
};

const WindowBanner = ({
  period,
  isOpen,
  isPastDeadline,
  day,
  pendingCount,
  totalCount,
  reviewerLabel = "PM",
}) => {
  const [pYear, pMonth] = period.split("-").map(Number);
  const monthName = format(new Date(pYear, pMonth - 1, 1), "MMMM");
  const nextMonthDate = new Date(pYear, pMonth, 20);
  const nextOpenText = `20 ${format(nextMonthDate, "MMMM")}`;

  const windowDays = [20, 21, 22, 23, 24].map((d) => {
    const dt = new Date(pYear, pMonth - 1, d);
    return {
      dayNum: d,
      label: d === 24 ? "Last day" : format(dt, "EEE"),
      isToday: isOpen && d === day,
    };
  });

  const daysLeft = isOpen ? Math.max(0, 24 - day) : 0;

  return (
    <div className="bg-white rounded-2xl border border-line overflow-hidden">
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <IconTile
            icon={isOpen ? Calendar : Lock}
            tone={isOpen ? "green" : "red"}
            soft
            size="lg"
          />
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-ink leading-snug">
              {isOpen
                ? `${monthName} reviews are open`
                : `${monthName} reviews are closed`}
            </h2>
            <p className="text-[13px] text-muted mt-0.5">
              {isOpen
                ? `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left, ${pendingCount} of ${totalCount} to submit`
                : isPastDeadline
                ? `You missed ${pendingCount} review${pendingCount !== 1 ? "s" : ""}. The next window opens on ${nextOpenText}.`
                : `The next window opens on ${nextOpenText}.`}
            </p>
          </div>
        </div>

        {/* 20–24 Window Day Strip */}
        <div className="flex items-center gap-1.5 shrink-0">
          {windowDays.map((wd) => (
            <div
              key={wd.dayNum}
              className={`min-w-[54px] rounded-xl border px-2.5 py-1.5 text-center transition-colors ${
                wd.isToday
                  ? "border-2 border-brand bg-indigo-50 text-brand-dark"
                  : "border-line bg-white text-ink"
              }`}
            >
              <div className="text-[13.5px] font-bold leading-tight tabular-nums">
                {wd.dayNum}
              </div>
              <div
                className={`text-[10.5px] leading-tight mt-0.5 ${
                  wd.isToday ? "font-semibold text-brand-dark" : "text-muted"
                }`}
              >
                {wd.isToday ? "Today" : wd.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="px-5 py-2.5 border-t border-line-soft bg-surface flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
          <span>Open from the 20th to the 24th each month</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
          <span>Needed for the monthly bonus</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <UserCheck className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
          <span>Your {reviewerLabel} reviews each one</span>
        </span>
      </div>
    </div>
  );
};

const ProjectEvalPanel = ({
  project,
  employeeId,
  submittedBy,
  existing,
  reviewerLabel = "PM",
  isLateSubmission = false,
  onLateSubmitSuccess,
  useLegacyForm = false,
  role = "employee",
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(isLateSubmission || defaultExpanded);
  const queryClient = useQueryClient();

  const [period] = useState(isLateSubmission ? "2026-09" : currentPeriod());
  const [ratings, setRatings] = useState({});
  const [comment, setComment] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const activeParams = useLegacyForm ? LEGACY_PERF_PARAMETERS : PERF_PARAMETERS;
  const currentEval = existing.find((e) => e.period === period) || null;

  const liveAverage = useLegacyForm
    ? averageOf(activeParams.map((p) => ratings[p.name]))
    : (weightedAverageOf(ratings) ?? averageOf(activeParams.map((p) => ratings[p.name])));
  const ratedCount = activeParams.filter((p) => ratings[p.name] != null).length;
  const isComplete = ratedCount === activeParams.length;

  const istInfo = useMemo(() => {
    const { year, day, month } = getISTDate();
    const [periodYear, periodMonth] = period.split("-").map(Number);

    let isOpen = false;
    let isPastDeadline = false;
    let isBeforeOpen = false;

    if (year > periodYear || (year === periodYear && month > periodMonth)) {
      isPastDeadline = true;
    } else if (year < periodYear || (year === periodYear && month < periodMonth)) {
      isBeforeOpen = true;
    } else {
      isOpen = day >= 20 && day <= 24;
      isPastDeadline = day > 24;
      isBeforeOpen = day < 20;
    }

    return { isOpen, isPastDeadline, isBeforeOpen, day };
  }, [period, role]);

  const submitMutation = useMutation({
    mutationFn: (data) => perfEvalApi.submit(data),
    onSuccess: (createdEval) => {
      queryClient.setQueryData(["my-perf-evals", employeeId], (old) => {
        if (!old) return { items: [createdEval], total: 1 };
        const existingItems = Array.isArray(old.items) ? old.items : [];
        const filtered = existingItems.filter((e) => e.id !== createdEval.id);
        const removed = existingItems.length - filtered.length;
        return {
          ...old,
          items: [createdEval, ...filtered],
          total: (old.total ?? existingItems.length) - removed + 1,
        };
      });
      toast.success("Review submitted");
      setRatings({});
      setComment("");
      if (onLateSubmitSuccess) onLateSubmitSuccess();
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to submit"),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const missing = activeParams.filter((p) => !ratings[p.name]);
    if (missing.length > 0) {
      toast.error("Please rate all parameters before submitting");
      return;
    }
    setConfirmOpen(true);
  };

  const confirmSubmit = () => {
    submitMutation.mutate(
      {
        project_id: project.id,
        employee_id: employeeId,
        period,
        parameter_values: activeParams.map((p) => ({
          name: p.name,
          employee_rating: ratings[p.name],
        })),
        overall_comment: comment.trim() || null,
        submitted_by: submittedBy,
      },
      { onSuccess: () => setConfirmOpen(false) },
    );
  };

  const [pYear, pMonth] = period.split("-").map(Number);
  const nextOpenText = `Opens on 20 ${format(new Date(pYear, pMonth, 20), "MMMM")}`;

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-surface/60 cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[14px] font-bold text-brand shrink-0">
            {(project.name || "P").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-[15px] text-ink truncate">
              {project.name}
            </p>
            <p className="text-[12px] text-muted truncate">
              {project.client || "Autonex"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {currentEval ? (
            <Badge
              tone={currentEval.status === "reviewed" ? "green" : "amber"}
              icon={currentEval.status === "reviewed" ? CheckCircle2 : Lock}
              size="md"
            >
              {currentEval.status === "reviewed" ? "Reviewed" : "Submitted"}
            </Badge>
          ) : istInfo.isPastDeadline ? (
            <Badge tone="red" icon={AlertCircle} size="md">
              Missed deadline
            </Badge>
          ) : ratedCount > 0 ? (
            <Badge tone="brand" icon={Clock} size="md">
              In progress
            </Badge>
          ) : (
            <Badge tone="amber" icon={Clock} size="md">
              To do
            </Badge>
          )}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-line-soft">
          {currentEval ? (
            <div className="p-5 space-y-4">
              <p className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-[12.5px] font-medium text-[#6B4100]">
                {currentEval.status === "reviewed"
                  ? `Your ${reviewerLabel} has reviewed this month's evaluation. See the ratings and feedback below.`
                  : `You've already submitted this month's evaluation. It's locked and pending your ${reviewerLabel}'s review.`}
              </p>
              <EvaluationDetail evaluation={currentEval} />
            </div>
          ) : !istInfo.isOpen ? (
            /* Window closed: Preview parameters grid */
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-semibold text-ink">
                  What you will rate next time
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Lock className="h-3.5 w-3.5" />
                  <span>{nextOpenText}</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {activeParams.map((p) => {
                  const vis = PARAM_VISUALS[p.category] || {
                    icon: ClipboardList,
                    tone: "brand",
                  };
                  return (
                    <div
                      key={p.name}
                      className="flex items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-2.5"
                    >
                      <IconTile icon={vis.icon} tone={vis.tone} soft size="md" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink leading-snug line-clamp-2">
                          {p.name}
                        </p>
                        <p className="text-[11.5px] text-muted truncate mt-0.5">
                          {p.category || p.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Window open: Clean rating form */
            <form onSubmit={handleSubmit}>
              <div className="divide-y divide-line-soft">
                {activeParams.map((p) => {
                  const vis = PARAM_VISUALS[p.category] || {
                    icon: ClipboardList,
                    tone: "brand",
                  };
                  const val = ratings[p.name] || null;
                  return (
                    <div
                      key={p.name}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <IconTile icon={vis.icon} tone={vis.tone} soft size="md" />
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-ink truncate">
                            {p.name}
                          </p>
                          <p className="text-[12px] text-muted truncate">
                            {p.category || p.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 self-end sm:self-center">
                        <StarRating
                          value={val}
                          onChange={(v) => setRatings((m) => ({ ...m, [p.name]: v }))}
                        />
                        <span className="w-[100px] text-right text-[12.5px] font-medium text-ink">
                          {val ? RATING_LABELS[val] || `${val} / 5` : (
                            <span className="text-muted">Not rated</span>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-4 border-t border-line-soft space-y-3">
                <div>
                  <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                    Overall comment{" "}
                    <span className="font-normal text-muted">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What did you work on this month? What went well?"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13.5px] text-ink placeholder:text-faint outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/20 resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-4">
                    <span className="text-[13px] font-semibold text-ink tabular-nums">
                      {ratedCount} of {activeParams.length} rated
                    </span>
                    <div className="w-28 h-1.5 rounded-full bg-surface-head overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0B7D62] transition-all duration-300"
                        style={{
                          width: `${(ratedCount / activeParams.length) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="text-[13px] text-muted tabular-nums">
                      Average{" "}
                      <b className="font-bold text-ink">
                        {liveAverage != null ? liveAverage.toFixed(1) : "—"}
                      </b>{" "}
                      / 5
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitMutation.isPending || !isComplete}
                    className={`inline-flex h-[38px] items-center gap-2 rounded-control px-4 text-[13.5px] font-semibold transition-colors ${
                      isComplete && !submitMutation.isPending
                        ? "bg-brand text-white hover:bg-brand-dark cursor-pointer"
                        : "bg-surface-head text-muted border border-line cursor-not-allowed"
                    }`}
                  >
                    <span>
                      {submitMutation.isPending ? "Submitting..." : "Submit review"}
                    </span>
                    <Send className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmSubmit}
        title="Submit review?"
        message={`Submit your ${formatPeriod(period)} review for "${project.name}"? Once submitted it is locked and cannot be edited.`}
        confirmText="Submit"
        variant="info"
        isPending={submitMutation.isPending}
      />
    </article>
  );
};

const PM_SELF_PROJECT = {
  id: 0,
  name: "My Self-Evaluation",
  client: "Reviewed by Admin",
};

const HistoryReviewCard = ({ evaluation, projectName, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  const params = Array.isArray(evaluation.parameter_values)
    ? evaluation.parameter_values
    : [];
  const pmAvg =
    evaluation.pm_average ??
    averageOf(params.map((p) => p.pm_rating));
  const submittedStr = evaluation.submitted_at || evaluation.created_at;
  const submittedFormatted = submittedStr
    ? format(new Date(submittedStr), "d MMM yyyy")
    : "—";

  return (
    <div className="bg-white rounded-2xl border border-line overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-surface/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-indigo-50 text-brand font-bold text-[14px] grid place-items-center shrink-0">
            {(projectName || "P").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-[15px] text-ink truncate">
              {projectName}
            </p>
            <p className="text-[12px] text-muted">
              Submitted {submittedFormatted}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Badge
            tone={evaluation.status === "reviewed" ? "green" : "amber"}
            icon={evaluation.status === "reviewed" ? CheckCircle2 : Clock}
            size="md"
          >
            {evaluation.status === "reviewed" ? "Reviewed" : "Submitted"}
          </Badge>
          {pmAvg != null && (
            <Badge tone="amber" icon={Star} size="md">
              {Number(pmAvg).toFixed(1)} / 5
            </Badge>
          )}
          {open ? (
            <ChevronUp className="h-4 w-4 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" />
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-line-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-head border-b border-line text-[12px] font-semibold text-muted">
                  <th className="px-5 py-2.5 w-[52%]">What was rated</th>
                  <th className="px-4 py-2.5 w-[16%]">PM decision</th>
                  <th className="px-4 py-2.5 w-[16%]">My rating</th>
                  <th className="px-5 py-2.5 w-[16%]">PM rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {params.map((p) => {
                  const meta = PERF_PARAMETERS.find((m) => m.name === p.name);
                  const vis = PARAM_VISUALS[meta?.category] || {
                    icon: ClipboardList,
                    tone: "brand",
                  };
                  const approved =
                    p.pm_rating != null || evaluation.status === "reviewed";
                  return (
                    <tr key={p.name} className="hover:bg-surface/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <IconTile icon={vis.icon} tone={vis.tone} soft size="md" />
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-semibold text-ink">
                              {p.name}
                            </p>
                            {meta?.category && (
                              <p className="text-[12px] text-muted">
                                {meta.category}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {approved ? (
                          <Badge tone="green" icon={CheckCircle2} size="sm">
                            Approved
                          </Badge>
                        ) : (
                          <Badge tone="amber" icon={Clock} size="sm">
                            Pending
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StarsDisplay value={p.employee_rating} />
                      </td>
                      <td className="px-5 py-3">
                        {p.pm_rating != null ? (
                          <StarsDisplay value={p.pm_rating} />
                        ) : (
                          <span className="text-[12px] text-faint">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {evaluation.overall_comment && (
            <div className="px-5 py-3.5 border-t border-line-soft bg-surface">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink mb-1">
                <MessageSquare className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
                <span>My comment</span>
              </div>
              <p className="text-[13px] text-muted leading-relaxed">
                {evaluation.overall_comment}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const SelfEvaluationPage = () => {
  const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  const storedRole = localStorage.getItem("role") || storedUser.role || "employee";
  const { data: account } = useQuery({
    queryKey: ["auth-me"],
    queryFn: authApi.me,
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(storedUser?.id || storedUser?.employee_id),
  });
  const user = { ...storedUser, ...(account || {}) };
  const role = user.role || storedRole;
  const useLegacyForm = usesLegacySelfEval({ ...user, role });
  const isPm = role === "pm" || role === "hr";
  const employeeId = user.employee_id;

  const maxHistoryMonth = shiftPeriod(currentPeriod(), -1);
  const [tab, setTab] = useState("reviews");
  const [historyMonth, setHistoryMonth] = useState(maxHistoryMonth);

  const { data: allocations = [], isLoading: allocLoading } = useQuery({
    queryKey: ["my-allocations", employeeId],
    queryFn: () => allocationApi.getByEmployee(employeeId),
    enabled: !!employeeId && !isPm,
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["sub-projects"],
    queryFn: () => subProjectApi.getAll(),
    enabled: !isPm,
  });
  const { data: myEvalsData, isLoading: evalsLoading, isError: evalsError } = useQuery({
    queryKey: ["my-perf-evals", employeeId],
    queryFn: () => perfEvalApi.getAll({ employee_id: employeeId, limit: 500 }),
    enabled: !!employeeId,
  });
  const myEvals = myEvalsData?.items || [];

  const myProjects = useMemo(() => {
    const ids = new Set(allocations.map((a) => a.sub_project_id));
    return projects
      .filter((p) => ids.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allocations, projects]);

  const evalsByProject = (projectId) =>
    myEvals.filter((e) => e.project_id === projectId);
  const isLoading = evalsLoading || (!isPm && allocLoading);

  const projName = (id) =>
    id === 0
      ? PM_SELF_PROJECT.name
      : projects.find((p) => p.id === id)?.name || `Project #${id}`;

  const historyRows = useMemo(
    () => myEvals.filter((e) => e.period === historyMonth),
    [myEvals, historyMonth],
  );

  // Window status for Reviews banner
  const curPeriod = currentPeriod();
  const { year: istY, month: istM, day: istDay } = getISTDate();
  const [curPYear, curPMonth] = curPeriod.split("-").map(Number);
  const isWindowOpen =
    istY === curPYear && istM === curPMonth && istDay >= 20 && istDay <= 24;
  const isWindowPast =
    istY > curPYear ||
    (istY === curPYear && istM > curPMonth) ||
    (istY === curPYear && istM === curPMonth && istDay > 24);

  const targetProjects = isPm ? [PM_SELF_PROJECT] : myProjects;
  const pendingForCurPeriod = targetProjects.filter(
    (p) => !evalsByProject(p.id).some((e) => e.period === curPeriod),
  ).length;

  // History KPI aggregates
  const historyStats = useMemo(() => {
    const myVals = historyRows
      .map((r) => {
        const params = Array.isArray(r.parameter_values) ? r.parameter_values : [];
        return r.employee_average ?? averageOf(params.map((p) => p.employee_rating));
      })
      .filter((v) => v != null);
    const pmVals = historyRows
      .map((r) => {
        const params = Array.isArray(r.parameter_values) ? r.parameter_values : [];
        return r.pm_average ?? averageOf(params.map((p) => p.pm_rating));
      })
      .filter((v) => v != null);

    const myAvg = myVals.length
      ? (myVals.reduce((a, b) => a + b, 0) / myVals.length).toFixed(1)
      : "—";
    const pmAvg = pmVals.length
      ? (pmVals.reduce((a, b) => a + b, 0) / pmVals.length).toFixed(1)
      : "—";
    const reviewedCount = historyRows.filter((r) => r.status === "reviewed").length;

    return { myAvg, pmAvg, reviewedCount };
  }, [historyRows]);

  const historyContent = (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard
          icon={User}
          tone="brand"
          title="My rating"
          value={historyStats.myAvg}
          unit="out of 5"
          visual={
            historyStats.myAvg !== "—" ? (
              <StarsDisplay value={Number(historyStats.myAvg)} size={15} />
            ) : null
          }
        />
        <KpiCard
          icon={UserCheck}
          tone="amber"
          title="PM rating"
          value={historyStats.pmAvg}
          unit="out of 5"
          visual={
            historyStats.pmAvg !== "—" ? (
              <StarsDisplay value={Number(historyStats.pmAvg)} size={15} />
            ) : null
          }
        />
        <KpiCard
          icon={CheckCircle2}
          tone="green"
          title="Reviews"
          value={historyStats.reviewedCount}
          unit={`of ${historyRows.length} reviewed`}
        />
      </KpiGrid>

      {isLoading ? (
        <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-muted">
          Loading...
        </div>
      ) : evalsError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-10 text-center text-[#A3142D]">
          <h2 className="text-base font-semibold">Couldn't load your history</h2>
          <p className="mt-1 text-xs">
            Something went wrong fetching your past reviews. Try refreshing.
          </p>
        </div>
      ) : historyRows.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white p-12 text-center">
          <HistoryIcon className="mx-auto h-10 w-10 text-muted" />
          <h2 className="mt-3 text-base font-semibold text-ink">
            No reviews for {formatPeriod(historyMonth)}
          </h2>
          <p className="mt-1 text-xs text-muted">
            Step to a different month to see your past submissions.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {historyRows.map((row, idx) => (
            <HistoryReviewCard
              key={row.id}
              evaluation={row}
              projectName={projName(row.project_id)}
              defaultOpen={idx === 0}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <Tabs
        items={[
          { key: "reviews", label: "Reviews", icon: ClipboardList },
          { key: "history", label: "History", icon: HistoryIcon },
        ]}
        value={tab}
        onChange={setTab}
        right={
          tab === "history" ? (
            <MonthStepper
              period={historyMonth}
              onChange={setHistoryMonth}
              max={maxHistoryMonth}
            />
          ) : null
        }
      />

      {tab === "history" ? (
        historyContent
      ) : (
        <div className="space-y-4">
          <WindowBanner
            period={curPeriod}
            isOpen={isWindowOpen}
            isPastDeadline={isWindowPast}
            day={istDay}
            pendingCount={pendingForCurPeriod}
            totalCount={targetProjects.length}
            reviewerLabel={isPm ? "Admin" : "PM"}
          />

          {isLoading ? (
            <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-muted">
              Loading...
            </div>
          ) : targetProjects.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white p-12 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-muted" />
              <h2 className="mt-3 text-base font-semibold text-ink">
                No projects allocated
              </h2>
              <p className="mt-1 text-xs text-muted">
                You'll be able to submit reviews once you're allocated to a project.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {targetProjects.map((project, idx) => (
                <ProjectEvalPanel
                  key={project.id}
                  project={project}
                  employeeId={employeeId}
                  submittedBy={user.id}
                  existing={evalsByProject(project.id)}
                  reviewerLabel={isPm ? "Admin" : "PM"}
                  useLegacyForm={useLegacyForm}
                  role={role}
                  defaultExpanded={idx === 0}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SelfEvaluationPage;
