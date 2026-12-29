/* eslint-disable react/prop-types */
import { useState } from "react";
import { Bell, CheckCircle2, Clock, GraduationCap, ListChecks, TrendingUp, Users2 } from "lucide-react";
import toast from "react-hot-toast";
import { INITIAL_TRAINEES } from "../../mock/trainingMockData";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ChoiceMenu from "../ui/ChoiceMenu";
import EmptyState from "../ui/EmptyState";
import IconButton from "../ui/IconButton";
import KpiCard, { KpiGrid, KpiPeople, KpiRing, KpiRows, KpiTiles } from "../ui/KpiCard";
import SearchBar from "../ui/SearchBar";
import Segmented from "../ui/Segmented";
import Table from "../ui/Table";
import { toneOf } from "../ui/tones";
import UserAvatar from "../ui/UserAvatar";
import { deadlineDay, plural } from "./trainingStyles";

const PAGE_SIZE = 10;
const DAY_MS = 86_400_000;
const STATES = {
  overdue: { label: "Overdue", tone: "red", rank: 0 },
  behind: { label: "Behind", tone: "amber", rank: 1 },
  progress: { label: "In progress", tone: "brand", rank: 2 },
  completed: { label: "Completed", tone: "green", rank: 3 },
};

/**
 * Overdue once the cluster's date has passed. Behind under half the modules,
 * or under 75% with two days left.
 */
const stateOf = (trainee, percent, deadline) => {
  if (trainee.status === "Completed" || percent >= 100) return "completed";
  const due = deadline ? new Date(deadline).getTime() : NaN;
  const daysLeft = Number.isNaN(due) ? null : (due - Date.now()) / DAY_MS;
  if (daysLeft !== null && daysLeft < 0) return "overdue";
  if (percent < 50 || (daysLeft !== null && daysLeft <= 2 && percent < 75)) return "behind";
  return "progress";
};

export default function CourseProgressTab({ clusters }) {
  const [query, setQuery] = useState("");
  const [cluster, setCluster] = useState("all");
  const [state, setState] = useState("all");
  const [page, setPage] = useState(1);

  // People who need attention come first.
  const rows = INITIAL_TRAINEES.map((r) => {
    const percent = Math.round((r.modulesCompleted / r.totalModules) * 100);
    return { ...r, percent, state: stateOf(r, percent, clusters.find((c) => c.name === r.clusterName)?.deadline) };
  }).sort((a, b) => STATES[a.state].rank - STATES[b.state].rank || a.percent - b.percent);

  const count = (key) => rows.filter((r) => r.state === key).length;
  const attention = count("overdue") + count("behind");
  const open = rows.length - count("completed");
  const average = (key) => Math.round(rows.reduce((n, r) => n + r[key], 0) / Math.max(1, rows.length));
  const words = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (cluster === "all" || r.clusterName === cluster) &&
      (state === "all" || r.state === state) &&
      (!words || `${r.name} ${r.email} ${r.courseName}`.toLowerCase().includes(words)),
  );
  const change = (set) => (value) => {
    set(value);
    setPage(1);
  };
  const toggle = (key) => () => change(setState)(state === key ? "all" : key);
  // These trainees are samples until the server has course progress.
  const remind = () => toast("Trainees are sample data for now, so no reminder was sent");

  const columns = [
    {
      key: "name",
      label: "Trainee",
      width: "w-[23%]",
      render: (name, r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar name={name} />
          <div className="min-w-0 leading-[1.45]">
            <p className="truncate text-[12.8px] font-semibold">{name}</p>
            <p className="truncate text-[11.5px] text-muted">{r.role}</p>
          </div>
        </div>
      ),
    },
    {
      key: "courseName",
      label: "Course",
      width: "w-[24%]",
      render: (course, r) => (
        <div className="min-w-0 leading-[1.45]">
          <p className="truncate font-semibold" title={course}>
            {course}
          </p>
          <p className="truncate text-[11.5px] text-muted" title={r.clusterName}>
            {r.clusterName}
          </p>
        </div>
      ),
    },
    {
      key: "percent",
      label: "Modules",
      width: "w-[18%]",
      render: (percent, r) => (
        <div className="pr-3">
          <p className="flex justify-between text-[12px]">
            <span className="text-muted">
              <b className="text-ink">{r.modulesCompleted}</b> of {r.totalModules}
            </span>
            <b>{percent}%</b>
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded bg-[#E9ECF4]">
            <div className="h-1.5 origin-left animate-grow-x rounded" style={{ width: `${percent}%`, background: toneOf(STATES[r.state].tone).hex }} />
          </div>
        </div>
      ),
    },
    { key: "videosWatchedPct", label: "Videos", width: "w-[8%]", render: (v) => `${v}%` },
    { key: "quizAverage", label: "Quiz average", width: "w-[10%]", render: (v) => <b>{v}%</b> },
    {
      key: "state",
      label: "Status",
      width: "w-[12%]",
      render: (key, r) => (
        <Badge tone={STATES[key].tone} dot title={`Last active ${deadlineDay(r.lastActive.replace(" ", "T"))}`}>
          {STATES[key].label}
        </Badge>
      ),
    },
    {
      key: "id",
      label: "",
      width: "w-[5%]",
      render: (_, r) => r.state !== "completed" && <IconButton icon={Bell} variant="amber" label={`Remind ${r.name}`} onClick={remind} />,
    },
  ];

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard
          icon={TrendingUp}
          title="Average progress"
          value={average("percent")}
          unit="%"
          sub="of modules finished"
          visual={<KpiRing percent={average("percent")} tone="brand" />}
          footer={`Across ${plural(rows.length, "trainee")}`}
        />
        <KpiCard
          icon={GraduationCap}
          tone="green"
          title="Trainees"
          value={rows.length}
          unit="people"
          sub="in training"
          onClick={() => change(setState)("all")}
          visual={
            <KpiRows
              rows={[
                { label: "Completed", value: count("completed"), tone: "green", active: state === "completed", onClick: toggle("completed") },
                { label: "Still open", value: open, tone: "brand" },
              ]}
            />
          }
          footer={
            <span>
              <b className="text-emerald-800">{count("completed")}</b> ready for the final test
            </span>
          }
        />
        <KpiCard
          icon={ListChecks}
          tone="violet"
          title="Quiz average"
          value={average("quizAverage")}
          unit="%"
          sub="in all quizzes"
          visual={<KpiRing percent={average("quizAverage")} tone="violet" />}
          footer={
            <span>
              <b className="text-ink">{average("videosWatchedPct")}%</b> of videos watched
            </span>
          }
        />
        <KpiCard
          icon={Clock}
          tone="amber"
          title="Need attention"
          value={attention}
          unit={attention === 1 ? "person" : "people"}
          sub="late or behind"
          visual={
            attention > 0 ? (
              <KpiTiles
                minWidth={79}
                tiles={[
                  { icon: Clock, value: count("overdue"), label: "Overdue", tone: "red", active: state === "overdue", onClick: toggle("overdue") },
                  { icon: TrendingUp, value: count("behind"), label: "Behind", tone: "amber", active: state === "behind", onClick: toggle("behind") },
                ]}
              />
            ) : (
              <KpiPeople groups={[{ count: rows.length, tone: "green" }]} />
            )
          }
          footer={attention ? "They are listed first" : "Everyone is on track"}
        />
      </KpiGrid>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SearchBar placeholder="Search trainees or courses..." value={query} onChange={change(setQuery)} size="lg" width="w-64 max-w-full" />
          <Segmented
            accent
            label="Status"
            value={state}
            onChange={change(setState)}
            items={[{ key: "all", label: "All", count: rows.length }, ...Object.entries(STATES).map(([key, s]) => ({ key, label: s.label, count: count(key) }))]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="lg"
            disabled={open === 0}
            onClick={remind}
            className="!border-[#EBC06A] !bg-amber-100 !text-[12.8px] !text-[#6B4100] hover:!bg-[#FBE3B0]"
          >
            <Bell className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            Remind {open}
          </Button>
          <ChoiceMenu
            icon={Users2}
            name="Cluster"
            width={256}
            value={cluster}
            onChange={change(setCluster)}
            active={cluster !== "all"}
            options={[{ value: "all", label: "All clusters" }, ...[...new Set(rows.map((r) => r.clusterName))].map((name) => ({ value: name, label: name }))]}
          />
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[51px]"
        minWidth={992}
        className="overflow-hidden"
        columns={columns}
        data={shown}
        currentPage={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyState={<EmptyState icon={CheckCircle2} tone="green" title="Nobody matches" description="Try another search, status or cluster" />}
      />
    </div>
  );
}
