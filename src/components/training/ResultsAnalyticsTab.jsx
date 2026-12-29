/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Award, Bell, Calendar, CheckCircle2, Clock, FileText, RefreshCw, ShieldAlert, ShieldCheck, Users2, Video, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { assessmentApi } from "../../services/api";
import { formatDisplayName } from "../../utils/displayName";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Dropdown from "../ui/Dropdown";
import EmptyState from "../ui/EmptyState";
import FilterMenu, { FilterField } from "../ui/FilterMenu";
import IconButton from "../ui/IconButton";
import KpiCard, { KpiGrid, KpiPeople, KpiRows, KpiTiles } from "../ui/KpiCard";
import SearchBar from "../ui/SearchBar";
import Segmented from "../ui/Segmented";
import Table from "../ui/Table";
import UserAvatar from "../ui/UserAvatar";
import { ExtendPersonDialog, RetestDialog, ScorecardDialog, VideoDialog, formatDuration } from "./ScorecardDialogs";
import { deadlineDay, dueText, plural, shortName, testTypeMeta } from "./trainingStyles";

const PAGE_SIZE = 10;
const STATUS = {
  passed: { label: "Passed", tone: "green", icon: CheckCircle2 },
  failed: { label: "Failed", tone: "red", icon: XCircle },
  in_progress: { label: "In progress", tone: "blue", icon: Clock },
  assigned: { label: "Not started", tone: "amber", icon: Clock },
  cancelled: { label: "Cancelled", tone: "neutral", icon: XCircle },
};
const OPEN = ["assigned", "in_progress"];

const problem = (err, fallback) => (typeof err?.response?.data?.detail === "string" ? err.response.data.detail : fallback);
/** "Assessment 1 - General Skills" -> "Assessment 1". */
const shortTitle = (title) => String(title || "").split(/ [-–] /)[0];

const statusBadge = (row) => {
  const s = STATUS[row.status] || STATUS.assigned;
  // Someone given a retest is "assigned" again although they have sat it before.
  const again = row.status === "assigned" && (row.attempts_used > 0 || row.attempts?.length > 0);
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {again ? "Can retake" : s.label}
    </Badge>
  );
};

function ProgressKpis({ summary: s, assessments, rows, loading, status, onStatus }) {
  const total = s.total || 0;
  const took = s.attempted ?? (s.passed || 0) + (s.failed || 0);
  const notStarted = s.not_started ?? Math.max(0, total - took - (s.in_progress || 0));
  const final = (s.passed || 0) + (s.failed || 0) > 0;
  const passed = final ? s.passed || 0 : s.latest_passed || 0;
  const failed = final ? s.failed || 0 : s.latest_failed || 0;
  const rate = final ? s.pass_rate : took > 0 ? s.attempt_pass_rate : null;
  const flagged = s.flagged || 0;
  const toggle = (key) => () => onStatus(status === key ? "all" : key);

  const known = assessments.filter((a) => a.duration_minutes);
  const marks = [...new Set((known.length ? known : rows).map((a) => a.passing_score).filter((m) => m != null))];
  const cameras = known.filter((a) => a.proctoring_config?.require_camera).length;

  return (
    <KpiGrid>
      <KpiCard
        icon={Users2}
        title="Active enrollments"
        value={total}
        unit="people"
        sub="enrolled now"
        loading={loading}
        onClick={() => onStatus("all")}
        visual={
          <KpiRows
            rows={[
              { label: "Attempted", value: took, tone: "green" },
              s.in_progress > 0 && { label: "In progress", value: s.in_progress, tone: "blue", active: status === "in_progress", onClick: toggle("in_progress") },
              { label: "Not started", value: notStarted, tone: "amber", active: status === "assigned", onClick: toggle("assigned") },
            ].filter(Boolean)}
          />
        }
        footer={
          <span>
            <b className="text-brand-dark">{total ? Math.round((took / total) * 100) : 0}%</b> have taken the test
          </span>
        }
      />
      <KpiCard
        icon={Award}
        tone="green"
        title="Pass rate"
        value={rate ?? 0}
        unit="%"
        sub={`of ${plural(took, "attempt")}`}
        loading={loading}
        onClick={toggle("passed")}
        visual={
          <KpiTiles
            minWidth={79}
            tiles={[
              { icon: CheckCircle2, value: passed, label: "Passed", tone: "green", active: status === "passed", onClick: toggle("passed") },
              { icon: AlertCircle, value: failed, label: "Failed", tone: "red", active: status === "failed", onClick: toggle("failed") },
            ]}
          />
        }
        footer={
          marks.length === 1 ? (
            <span>
              Pass mark is <b className="text-ink">{marks[0]}%</b>
            </span>
          ) : marks.length ? (
            "Pass marks differ by test"
          ) : (
            "No pass mark set"
          )
        }
      />
      <KpiCard
        icon={ShieldCheck}
        tone="amber"
        title="Integrity alerts"
        value={flagged}
        unit={flagged === 1 ? "person" : "people"}
        sub="flagged in the test"
        loading={loading}
        active={status === "flagged"}
        onClick={toggle("flagged")}
        visual={<KpiPeople groups={[{ count: flagged, color: "#C46A00" }]} />}
        footer="Tab switches, blurs and camera drops"
      />
      <KpiCard
        icon={Video}
        tone="blue"
        title="Proctoring videos"
        value={s.ready_videos || 0}
        unit={s.ready_videos === 1 ? "video" : "videos"}
        sub="ready to play"
        loading={loading}
        visual={<KpiTiles minWidth={79} tiles={[{ icon: Clock, value: "7 days", label: "Kept for", tone: "blue" }]} />}
        footer={
          !known.length
            ? "Recorded while people take a test"
            : cameras === known.length
              ? known.length === 1
                ? "Camera is required for this test"
                : "Camera is required for every test"
              : cameras
                ? `Camera is required for ${cameras} of ${known.length} tests`
                : "Camera is off for now"
        }
      />
    </KpiGrid>
  );
}

/**
 * Who has taken which test, with scores, alerts and recordings.
 * `readOnly` (project managers, team leads) hides retests, deadlines and
 * reminders, which the server refuses for those roles anyway.
 */
export default function ResultsAnalyticsTab({ assessments = [], clusters = [], readOnly = false }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [assessmentId, setAssessmentId] = useState("");
  const [clusterId, setClusterId] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scorecardId, setScorecardId] = useState(null);
  const [video, setVideo] = useState(null);
  const [retesting, setRetesting] = useState(null);
  const [extending, setExtending] = useState(null);
  const [reminded, setReminded] = useState([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  const params = { page, pageSize: PAGE_SIZE, search, status, assessmentId: assessmentId || undefined, clusterId: clusterId || undefined };
  const { data, isLoading, isPlaceholderData } = useQuery({
    queryKey: ["adminEnrollments", params],
    queryFn: () => assessmentApi.getAdminEnrollments(params),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
  });
  const rows = data?.items || [];
  const summary = data?.summary || {};
  const pending = (summary.assigned || 0) + (summary.in_progress || 0);

  const change = (set) => (value) => {
    set(value);
    setPage(1);
  };
  const clear = () => {
    setQuery("");
    setStatus("all");
    setAssessmentId("");
    setClusterId("");
    setPage(1);
  };

  // The server sends the changed row back: put it in every loaded page.
  const saved = (row, enrollmentId) => {
    if (row) {
      queryClient.setQueriesData({ queryKey: ["adminEnrollments"] }, (old) =>
        old?.items ? { ...old, items: old.items.map((i) => (i.enrollment_id === row.enrollment_id ? row : i)) } : old,
      );
    }
    queryClient.invalidateQueries({ queryKey: ["scorecard", enrollmentId] });
  };
  const retestMutation = useMutation({
    mutationFn: ({ id, reason }) => assessmentApi.grantRetest(id, reason),
    onSuccess: (res, { id }) => {
      saved(res?.row, id);
      toast.success(res?.detail || "Retest given");
      setRetesting(null);
    },
    onError: (err) => toast.error(problem(err, "Could not give a retest.")),
  });
  const extendMutation = useMutation({
    mutationFn: ({ id, deadline, reason }) => assessmentApi.extendDeadline(id, deadline, reason),
    onSuccess: (res, { id }) => {
      saved(res?.row, id);
      toast.success(res?.detail || "Deadline extended");
      setExtending(null);
    },
    onError: (err) => toast.error(problem(err, "Could not extend the deadline.")),
  });
  const remindMutation = useMutation({
    mutationFn: (payload) => assessmentApi.sendReminders(payload),
    onSuccess: (res, payload) => {
      if (payload.enrollment_ids) setReminded((old) => [...old, ...payload.enrollment_ids]);
      toast.success(res?.detail || "Reminders sent");
    },
    onError: (err) => toast.error(problem(err, "Could not send reminders.")),
  });
  const remindAll = () => {
    const scope = {
      ...(clusterId ? { cluster_id: Number(clusterId) } : {}),
      ...(assessmentId ? { assessment_id: Number(assessmentId) } : {}),
    };
    remindMutation.mutate(Object.keys(scope).length ? scope : { send_all_pending: true });
  };

  const columns = [
    {
      key: "employee_name",
      label: "Candidate",
      width: "w-[23%]",
      render: (name, r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar src={r.employee_avatar_url} name={name} />
          <div className="min-w-0 leading-[1.45]">
            <p className="truncate text-[12.8px] font-semibold" title={name}>
              {formatDisplayName(name) || name}
            </p>
            <p className="truncate text-[11.5px] text-muted" title={r.employee_email}>
              {r.employee_designation || r.employee_email || "Employee"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "assessment_title",
      label: "Assessment",
      width: "w-[21%]",
      render: (title, r) => (
        <div className="min-w-0 leading-[1.45]">
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold" title={title}>
              {shortTitle(title)}
            </span>
            <Badge tone="brand" size="sm" className="shrink-0">
              {testTypeMeta(r.test_type).label}
            </Badge>
          </p>
          <p className="truncate text-[11.5px] text-muted" title={r.cluster_name}>
            {shortName(r.cluster_name) || "No cluster"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[13%]",
      render: (_, r) => (
        <div
          className="flex items-center gap-1.5"
          title={r.attempts_used > 0 ? `${plural(r.tab_switch_count || 0, "tab switch", "tab switches")}, ${formatDuration(r.latest_time_spent_seconds)} spent` : undefined}
        >
          {statusBadge(r)}
          {r.is_flagged && (
            <span title={r.flag_reason || "Flagged during the test"} aria-label="Integrity alert" className="grid h-[24px] w-[24px] shrink-0 place-items-center rounded-full border border-amber-200 bg-amber-100 text-[#8F5200]">
              <ShieldAlert className="h-[13px] w-[13px]" strokeWidth={2} />
            </span>
          )}
        </div>
      ),
    },
    {
      key: "best_score",
      label: "Score",
      width: "w-[13%]",
      render: (score, r) => {
        const passed = r.status === "passed" || (r.status !== "failed" && r.latest_attempt_passed);
        const has = score !== null && score !== undefined;
        return (
          <div className="leading-[1.45]">
            <p className={`font-semibold ${!has ? "text-ink" : passed ? "text-emerald-800" : "text-[#A3142D]"}`}>
              {has ? `${Number(Number(score).toFixed(1))}%` : "No score"}
            </p>
            <p
              className="truncate text-[11.5px] text-muted"
              title={[
                r.latest_attempt_at && `Last taken ${deadlineDay(r.latest_attempt_at)}`,
                r.extra_attempts > 0 && `${plural(r.extra_attempts, "retest")} given`,
                r.is_prior_attempt && "Taken before this assignment",
              ].filter(Boolean).join(", ") || undefined}
            >
              {r.attempts_used || 0} of {plural(Number(r.max_attempts || 1) + Number(r.extra_attempts || 0), "attempt")}
            </p>
          </div>
        );
      },
    },
    {
      key: "effective_deadline",
      label: "Deadline",
      width: "w-[14%]",
      render: (due, r) => {
        if (!due) return <span className="text-muted">No deadline</span>;
        const late = new Date(due) < new Date();
        return (
          <div className="leading-[1.45]">
            <p className="font-semibold">{deadlineDay(due)}</p>
            <p className={`text-[11.5px] ${OPEN.includes(r.status) && late ? "font-semibold text-[#A3142D]" : "text-muted"}`}>
              {OPEN.includes(r.status) ? dueText(due) : r.latest_attempt_at ? `Taken ${deadlineDay(r.latest_attempt_at)}` : ""}
            </p>
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      width: "w-[16%]",
      render: (_, r) => {
        const sent = reminded.includes(r.enrollment_id);
        return (
          <div className="flex gap-1.5">
            <IconButton icon={FileText} variant="brandSoft" label="Open scorecard" onClick={() => setScorecardId(r.enrollment_id)} />
            {r.latest_attempt_id && r.recording_status === "ready" && (
              <IconButton
                icon={Video}
                variant="brand"
                label="Watch recording"
                onClick={() =>
                  setVideo({ attemptId: r.latest_attempt_id, candidateName: r.employee_name, assessmentTitle: r.assessment_title, attemptNumber: r.latest_attempt_number })
                }
              />
            )}
            {!readOnly && ["assigned", "failed"].includes(r.status) && (
              <IconButton icon={RefreshCw} label="Give a retest" onClick={() => setRetesting(r)} />
            )}
            {!readOnly && [...OPEN, "failed"].includes(r.status) && (
              <IconButton icon={Calendar} label="Extend deadline" onClick={() => setExtending(r)} />
            )}
            {!readOnly && OPEN.includes(r.status) && (
              <IconButton
                icon={sent ? CheckCircle2 : Bell}
                variant={sent ? "approve" : "amber"}
                label={sent ? "Reminder sent" : "Send reminder"}
                disabled={remindMutation.isPending || sent}
                className="disabled:!opacity-100"
                onClick={() => remindMutation.mutate({ enrollment_ids: [r.enrollment_id] })}
              />
            )}
          </div>
        );
      },
    },
  ];

  const inScope = assessmentId ? assessments.filter((a) => String(a.id) === assessmentId) : assessments;
  const narrowed = !!(search || status !== "all" || assessmentId || clusterId);

  return (
    <div className="space-y-4">
      <ProgressKpis summary={summary} assessments={inScope} rows={rows} loading={isLoading} status={status} onStatus={change(setStatus)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SearchBar placeholder="Search candidates..." value={query} onChange={setQuery} size="lg" width="w-64 max-w-full" />
          <Segmented
            accent
            label="Status"
            value={status}
            onChange={change(setStatus)}
            items={[
              { key: "all", label: "All", count: summary.total },
              { key: "flagged", label: "Flagged", count: summary.flagged },
              { key: "failed", label: "Failed", count: summary.failed },
              { key: "in_progress", label: "In progress", count: summary.in_progress },
              { key: "assigned", label: "Not started", count: summary.assigned },
              { key: "passed", label: "Passed", count: summary.passed },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <Button
              variant="outline"
              size="lg"
              disabled={remindMutation.isPending || pending === 0}
              title={pending === 0 ? "Nobody is waiting to take a test" : "Sends a reminder to everyone who has not finished"}
              onClick={remindAll}
              className="!border-[#EBC06A] !bg-amber-100 !text-[12.8px] !text-[#6B4100] hover:!bg-[#FBE3B0]"
            >
              <Bell className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Remind pending {pending}
            </Button>
          )}
          <FilterMenu
            open={filtersOpen}
            setOpen={setFiltersOpen}
            count={(assessmentId ? 1 : 0) + (clusterId ? 1 : 0)}
            onClear={() => {
              setAssessmentId("");
              setClusterId("");
              setPage(1);
            }}
          >
            <FilterField label="Assessment">
              <Dropdown
                value={assessmentId}
                onChange={change(setAssessmentId)}
                options={[{ value: "", label: "All assessments" }, ...assessments.map((a) => ({ value: String(a.id), label: a.title }))]}
              />
            </FilterField>
            <FilterField label="Cluster">
              <Dropdown
                value={clusterId}
                onChange={change(setClusterId)}
                options={[{ value: "", label: "All clusters" }, ...clusters.map((c) => ({ value: String(c.id), label: c.name }))]}
              />
            </FilterField>
          </FilterMenu>
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[51px]"
        minWidth={992}
        className={`overflow-hidden transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
        columns={columns}
        data={rows}
        getRowId={(r) => r.enrollment_id}
        loading={isLoading}
        skeletonRows={PAGE_SIZE}
        currentPage={page}
        pageSize={PAGE_SIZE}
        totalItems={data?.total_items || 0}
        onPageChange={setPage}
        emptyState={
          <EmptyState
            icon={ShieldCheck}
            title={narrowed ? "Nobody matches" : "Nobody is enrolled yet"}
            description={narrowed ? "Try another search or filter" : readOnly ? "People show here once a test is assigned to them" : "Assign a published assessment to a cluster to start"}
            action={
              narrowed && (
                <Button variant="outline" onClick={clear}>
                  Show everyone
                </Button>
              )
            }
          />
        }
      />

      {scorecardId && <ScorecardDialog enrollmentId={scorecardId} statusBadge={statusBadge} onPlay={setVideo} onClose={() => setScorecardId(null)} />}
      {video && <VideoDialog target={video} onClose={() => setVideo(null)} />}
      {retesting && (
        <RetestDialog
          row={retesting}
          isPending={retestMutation.isPending}
          onSubmit={(reason) => retestMutation.mutate({ id: retesting.enrollment_id, reason })}
          onClose={() => setRetesting(null)}
        />
      )}
      {extending && (
        <ExtendPersonDialog
          row={extending}
          isPending={extendMutation.isPending}
          onSubmit={(deadline, reason) => extendMutation.mutate({ id: extending.enrollment_id, deadline, reason })}
          onClose={() => setExtending(null)}
        />
      )}
    </div>
  );
}
