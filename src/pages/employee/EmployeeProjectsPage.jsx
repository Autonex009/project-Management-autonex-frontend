import { useQuery } from "@tanstack/react-query";
import { subProjectApi } from "../../services/api";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  FolderKanban,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import Badge, { MoreCount } from "../../components/ui/Badge";
import IconTile from "../../components/ui/IconTile";
import UserAvatar from "../../components/ui/UserAvatar";

const formatDateSafe = (dateStr) => {
  if (!dateStr) return "Start date not set";
  try {
    return format(parseISO(dateStr), "d MMM yyyy");
  } catch {
    return dateStr;
  }
};

function getProgress(start, end) {
  if (!start || !end) return 0;
  try {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    const now = Date.now();
    if (now >= e) return 100;
    if (now <= s) return 0;
    return Math.round(((now - s) / (e - s)) * 100);
  } catch {
    return 0;
  }
}

const LeaderChip = ({ leader }) => {
  const isPM = leader.role === "Program Manager";
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-2.5 py-1">
      <UserAvatar
        src={leader.avatar_url}
        name={leader.name}
        size="w-5 h-5 text-[10px]"
      />
      <span className="text-[12.5px] font-medium text-ink">{leader.name}</span>
      <span
        className={`rounded px-1.5 py-px text-[10.5px] font-semibold ${
          isPM ? "bg-indigo-50 text-brand-dark" : "bg-blue-50 text-[#1558A8]"
        }`}
      >
        {isPM ? "PM" : "TL"}
      </span>
    </div>
  );
};

const AttendanceTiles = ({ stats }) => {
  const lastCheckin = stats.checked_in_today
    ? "Today"
    : stats.last_checkin_date
    ? format(parseISO(stats.last_checkin_date), "d MMM")
    : "None";

  return (
    <div className="grid grid-cols-3 gap-2.5">
      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5">
        <span className="h-7 w-7 rounded-lg bg-indigo-50 text-brand grid place-items-center shrink-0">
          <Clock className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <div className="text-[15px] font-bold text-ink leading-tight tabular-nums">
            {stats.total_days || 0}
          </div>
          <div className="text-[11px] text-muted truncate">Total days</div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5">
        <span className="h-7 w-7 rounded-lg bg-violet-50 text-[#6D45DB] grid place-items-center shrink-0">
          <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <div className="text-[15px] font-bold text-ink leading-tight tabular-nums">
            {stats.this_month_days || 0}
          </div>
          <div className="text-[11px] text-muted truncate">This month</div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5">
        <span className="h-7 w-7 rounded-lg bg-emerald-50 text-[#0B7D62] grid place-items-center shrink-0">
          <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <div className="text-[14px] font-bold text-ink leading-tight truncate">
            {lastCheckin}
          </div>
          <div className="text-[11px] text-muted truncate">Last check-in</div>
        </div>
      </div>
    </div>
  );
};

const PermanentProjectCard = ({ project }) => {
  const stats = project.checkin_stats || {};
  const leaders = [
    ...(project.program_managers || []),
    ...(project.team_leads || []),
  ];
  const initial = (project.name || "P").trim().charAt(0).toUpperCase();
  const isP0 =
    project.priority === "P0" || project.priority?.toLowerCase() === "high";
  const daysSoFar = project.active_start_date
    ? Math.max(
        0,
        differenceInCalendarDays(new Date(), parseISO(project.active_start_date)),
      )
    : null;
  const hasEnd = Boolean(project.active_end_date);
  const pct = hasEnd
    ? getProgress(project.active_start_date, project.active_end_date)
    : project.active_start_date
    ? 100
    : 0;

  return (
    <div className="bg-white rounded-2xl border border-line p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-brand font-bold text-[15px] grid place-items-center shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-bold text-ink leading-snug truncate">
              {project.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <Badge tone="green" size="sm" icon={CheckCircle2}>
                Permanent
              </Badge>
              {project.priority && (
                <Badge
                  tone={isP0 ? "red" : "neutral"}
                  shape="tag"
                  size="sm"
                >
                  {project.priority}
                </Badge>
              )}
              <span className="text-[12.5px] text-muted truncate">
                {project.client || "Autonex"}
                {project.project_type ? `, ${project.project_type.toLowerCase()}` : ""}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-[17px] font-bold text-ink leading-tight tabular-nums">
            {project.total_daily_hours || 8}h
          </div>
          <div className="text-[11.5px] text-muted">a day</div>
        </div>
      </div>

      {/* Leadership team */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
          <Users className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Leadership team</span>
        </div>
        {leaders.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {leaders.map((leader) => (
              <LeaderChip
                key={`${leader.role}-${leader.id}`}
                leader={leader}
              />
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-faint">No PM or Lead assigned yet</p>
        )}
      </div>

      {/* Attendance box */}
      <div className="rounded-xl border border-line-soft bg-surface p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
            <Calendar className="h-3.5 w-3.5 text-muted" strokeWidth={2} />
            <span>Attendance on this project</span>
          </span>
          {stats.checked_in_today && (
            <Badge tone="green" size="sm" icon={CheckCircle2}>
              Checked in today
            </Badge>
          )}
        </div>
        <AttendanceTiles stats={stats} />
      </div>

      {/* Timeline footer */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className={project.active_start_date ? "font-semibold text-ink" : "text-muted"}>
            {formatDateSafe(project.active_start_date)}
          </span>
          {daysSoFar !== null && (
            <span className="text-muted tabular-nums">
              {daysSoFar} days so far
            </span>
          )}
          <Badge tone="green" size="sm">
            {hasEnd ? formatDateSafe(project.active_end_date) : "Ongoing"}
          </Badge>
        </div>

        {project.active_start_date ? (
          <div className="h-1.5 w-full rounded-full bg-surface-head overflow-hidden">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className="h-1.5 flex-1 rounded-sm bg-line-soft"
              />
            ))}
          </div>
        )}
      </div>

      {/* Guidelines */}
      {project.guidelines && project.guidelines.length > 0 && (
        <div className="pt-3 border-t border-line-soft flex flex-wrap items-center gap-2">
          {project.guidelines.map((g) => (
            <a
              key={g.id}
              href={g.file_url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium bg-surface text-ink border border-line hover:text-brand transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-brand" />
              <span className="truncate max-w-[180px]">{g.title}</span>
              <ExternalLink className="w-3 h-3 text-muted" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

const TemporaryProjectCard = ({ project }) => {
  const stats = project.checkin_stats || {};
  const leaders = [
    ...(project.program_managers || []),
    ...(project.team_leads || []),
  ];
  const initial = (project.name || "P").trim().charAt(0).toUpperCase();
  const isP0 =
    project.priority === "P0" || project.priority?.toLowerCase() === "high";

  return (
    <div className="bg-white rounded-2xl border border-line p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* Left: Project identity & leadership */}
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-[#C46A00] font-bold text-[15px] grid place-items-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <h3 className="text-[15.5px] font-bold text-ink leading-snug truncate">
                {project.name}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <Badge tone="amber" size="sm" icon={Clock}>
                  Temporary
                </Badge>
                {project.priority && (
                  <Badge
                    tone={isP0 ? "red" : "neutral"}
                    shape="tag"
                    size="sm"
                  >
                    {project.priority}
                  </Badge>
                )}
                <span className="text-[12.5px] text-muted truncate">
                  {project.client || "Autonex"}
                  {project.project_type ? `, ${project.project_type.toLowerCase()}` : ""}
                </span>
              </div>
            </div>
          </div>

          <Badge tone="amber" size="sm" icon={Sparkles} className="shrink-0">
            Dynamic duty
          </Badge>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
            <Users className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Leadership team</span>
          </div>
          {leaders.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {leaders.map((leader) => (
                <LeaderChip
                  key={`${leader.role}-${leader.id}`}
                  leader={leader}
                />
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-faint">No PM or Lead assigned yet</p>
          )}
        </div>
      </div>

      {/* Right: Attendance & helper note */}
      <div className="space-y-3 lg:border-l lg:border-line-soft lg:pl-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
            <Calendar className="h-3.5 w-3.5 text-muted" strokeWidth={2} />
            <span>Attendance on this project</span>
          </span>
          <Badge tone="amber" size="sm">
            Temporary contributor
          </Badge>
        </div>

        <AttendanceTiles stats={stats} />

        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-[#6B4100]">
          <AlertCircle className="h-4 w-4 text-[#C46A00] shrink-0" strokeWidth={2} />
          <span>You chose this project at a morning check-in to help another team.</span>
        </div>
      </div>
    </div>
  );
};

const EmployeeProjectsPage = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["my-projects"],
    queryFn: () => subProjectApi.getMyProjects(),
    staleTime: 60 * 1000,
  });

  const permanentProjects = data?.permanent_projects || [];
  const temporaryProjects = data?.temporary_projects || [];
  const totalProjects = data?.total_projects || 0;
  const checkedInTodayAny = data?.checked_in_today_any || false;

  return (
    <div className="space-y-5">
      {/* Top Header & KPI Summary */}
      <div className="bg-white rounded-2xl border border-line px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-bold text-ink tracking-tight">
            My projects
          </h1>
          <p className="text-[13px] text-muted mt-0.5">
            Where you are allocated, and where you are helping out
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2">
            <IconTile icon={ShieldCheck} tone="green" size="md" />
            <div>
              <div className="text-[16px] font-bold text-ink leading-tight tabular-nums">
                {permanentProjects.length}
              </div>
              <div className="text-[11.5px] text-muted">Permanent</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2">
            <IconTile icon={Layers} tone="amber" size="md" />
            <div>
              <div className="text-[16px] font-bold text-ink leading-tight tabular-nums">
                {temporaryProjects.length}
              </div>
              <div className="text-[11.5px] text-muted">Temporary</div>
            </div>
          </div>

          <div
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 ${
              checkedInTodayAny
                ? "border-emerald-200 bg-emerald-50"
                : "border-line bg-white"
            }`}
          >
            <IconTile
              icon={checkedInTodayAny ? CheckCircle2 : Clock}
              tone={checkedInTodayAny ? "green" : "neutral"}
              size="md"
            />
            <div>
              <div
                className={`text-[14px] font-bold leading-tight ${
                  checkedInTodayAny ? "text-emerald-800" : "text-ink"
                }`}
              >
                {checkedInTodayAny ? "Checked in" : "Not checked in"}
              </div>
              <div
                className={`text-[11.5px] ${
                  checkedInTodayAny ? "text-emerald-700" : "text-muted"
                }`}
              >
                Today
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-white border border-line rounded-2xl animate-pulse" />
          <div className="h-64 bg-white border border-line rounded-2xl animate-pulse" />
        </div>
      ) : isError ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-8 text-center text-[#A3142D]">
          <AlertCircle className="w-10 h-10 mx-auto mb-2" />
          <h3 className="font-semibold text-base">Failed to load projects</h3>
          <p className="text-xs mt-1">
            An error occurred while fetching your projects.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 px-4 py-1.5 bg-[#D12F49] text-white text-xs font-semibold rounded-lg hover:bg-[#B01732] transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : totalProjects === 0 ? (
        <div className="bg-white rounded-2xl border border-line p-12 text-center">
          <FolderKanban className="w-12 h-12 text-muted mx-auto mb-4" />
          <p className="text-ink font-semibold text-base">No projects allocated</p>
          <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
            You currently have no active allocations or recent check-ins recorded. Contact your Program Manager for assignments.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {permanentProjects.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <IconTile icon={ShieldCheck} tone="green" size="sm" />
                <h2 className="text-[14.5px] font-bold text-ink">
                  Permanent allocations
                </h2>
                <MoreCount>{permanentProjects.length}</MoreCount>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {permanentProjects.map((project) => (
                  <PermanentProjectCard
                    key={`perm-${project.id}`}
                    project={project}
                  />
                ))}
              </div>
            </section>
          )}

          {temporaryProjects.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <IconTile icon={Layers} tone="amber" size="sm" />
                <h2 className="text-[14.5px] font-bold text-ink">
                  Temporary support
                </h2>
                <MoreCount>{temporaryProjects.length}</MoreCount>
                <span className="text-[12.5px] text-muted">
                  Found from your morning check-ins
                </span>
              </div>
              <div className="space-y-4">
                {temporaryProjects.map((project) => (
                  <TemporaryProjectCard
                    key={`temp-${project.id}`}
                    project={project}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default EmployeeProjectsPage;
