/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FolderKanban,
  Home,
  IndianRupee,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  Undo2,
  Users2,
  Workflow,
} from "lucide-react";
import { auditLogApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import Badge from "../components/ui/Badge";
import ChoiceMenu from "../components/ui/ChoiceMenu";
import DetailField from "../components/ui/DetailField";
import FilterButton from "../components/ui/FilterButton";
import RangeCalendar, { spanText } from "../components/ui/RangeCalendar";
import SearchBar from "../components/ui/SearchBar";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import { toneOf } from "../components/ui/tones";
import UserAvatar from "../components/ui/UserAvatar";
import { auditSummary, auditTone } from "../utils/auditSummary";
import { formatDisplayName } from "../utils/displayName";

const PAGE_KEY = "change-log";
const PAGE_SIZE = 25;
const NEW_VIEW = { page: 1, searchInput: "", category: "All", actorRole: "All", timeFilter: "all", dateFrom: "", dateTo: "" };

const ROLES = ["All", "Admin", "PM", "Employee", "HR", "Team Lead"].map((key) => ({ key, label: key === "All" ? "All Roles" : key }));
const ROLE_NAMES = { admin: "Admin", pm: "PM", employee: "Employee", hr: "HR", team_lead: "Team Lead", system: "System" };

const TIMES = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "custom", label: "Choose dates", stays: true },
];

const MODULES = {
  wfh: { icon: Home, tone: "violet" },
  leaves: { icon: Calendar, tone: "brand" },
  employees: { icon: Users2, tone: "green" },
  allocations: { icon: Workflow, tone: "blue" },
  projects: { icon: FolderKanban, tone: "blue" },
  "side projects": { icon: FolderKanban, tone: "blue" },
  access: { icon: KeyRound, tone: "amber" },
  payroll: { icon: IndianRupee, tone: "green" },
  guidelines: { icon: BookOpen, tone: "blue" },
  assessments: { icon: ShieldCheck, tone: "violet" },
  settings: { icon: Settings, tone: "neutral" },
};
const ACTION_ICONS = { green: Check, blue: Plus, red: Trash2, amber: Undo2, brand: Pencil };

const STATUS_TONES = {
  approved: "green", active: "green", hired: "green", published: "green",
  pending: "amber", draft: "amber", paused: "amber",
  rejected: "red", deleted: "red", archived: "red", inactive: "red",
};

const SpinningRefresh = ({ className = "", ...props }) => <RefreshCw className={`${className} animate-spin`} {...props} />;

// The server sends UTC. A time without an offset is read as UTC too.
const toDate = (iso) => {
  if (!iso) return null;
  const date = new Date(/(Z|[+-]\d{2}:\d{2})$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};
const clock = (date, pattern = "h:mm a") => format(date, pattern).replace(/[AP]M$/, (m) => m.toLowerCase());

const sentence = (text) => String(text || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
// "WFHRequest" and "leave" become "WFH request" and "Leave".
const entityName = (type) => sentence(String(type || "").replace(/([a-z]|[A-Z]{2,})([A-Z][a-z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`));

const isEmpty = (value) => value == null || value === "";
const showValue = (value) => (isEmpty(value) ? "Empty" : value === true ? "Yes" : value === false ? "No" : String(value));

const ValuePill = ({ value }) => {
  const text = showValue(value);
  const tone = STATUS_TONES[text.toLowerCase()];
  if (!tone && text.length > 28) return <span className="break-words pr-3 text-ink">{text}</span>;
  return (
    <Badge tone={tone || "neutral"} className={`min-w-[74px] justify-center !px-2.5 !py-0.5 !text-[12px] ${isEmpty(value) ? "!text-muted" : ""}`}>
      {tone ? sentence(text) : text}
    </Badge>
  );
};

const IdTag = ({ children }) => (
  <span className="rounded-[6px] border border-brand-line bg-brand-soft px-[7px] py-px text-[11.2px] font-bold text-brand-dark">#{children}</span>
);

/** The opened row: who, when, on what, and every field that changed. */
const LogDetails = ({ log, name }) => {
  const date = toDate(log.created_at);
  const fields = log.details || [];
  const changed = fields.filter((f) => showValue(f.from) !== showValue(f.to)).length;
  const grid = "grid grid-cols-[1fr_1fr_48px_1fr_1fr] items-center px-[14px] py-2";

  return (
    <div className="flex animate-rise flex-col gap-4 whitespace-normal border-b border-line-soft bg-surface px-5 pb-[18px] pt-4">
      <div className="grid grid-cols-[0.7fr_1.35fr_1.9fr_1.35fr_0.8fr] gap-[14px]">
        <DetailField label="Log">
          <IdTag>{log.id}</IdTag>
        </DetailField>
        <DetailField label="Time" icon={Clock}>
          {date ? `${format(date, "d MMM yyyy")}, ${clock(date, "h:mm:ss a")}` : "Not recorded"}
        </DetailField>
        <DetailField label="User">
          <span className="min-w-0 leading-[1.4]">
            {name}
            {log.actor?.email && <span className="block truncate text-[11.2px] font-normal text-muted">{log.actor.email}</span>}
          </span>
        </DetailField>
        <DetailField label="Target">
          {log.entity_type ? entityName(log.entity_type) : "Not recorded"}
          {log.entity_id != null && <IdTag>{log.entity_id}</IdTag>}
        </DetailField>
        <DetailField label="IP address">{log.ip || "Not recorded"}</DetailField>
      </div>

      {fields.length > 0 && (
        <div className="flex flex-col gap-[9px]">
          <div className="flex items-center gap-[7px] text-[12.8px] font-semibold text-ink">
            Field changes
            <span className="min-w-[19px] rounded-[10px] bg-brand px-1.5 py-px text-center text-[10.4px] text-white">{changed}</span>
          </div>
          <div className="overflow-hidden rounded-[10px] border border-line bg-white text-[12px] text-ink">
            <div className={`${grid} bg-surface-head text-[11.2px] font-semibold text-muted`}>
              <span>Field</span>
              <span>Original value</span>
              <span />
              <span>New value</span>
              <span />
            </div>
            {fields.map((f, i) => (
              <div key={`${f.field}-${i}`} className={`${grid} border-t border-line-faint`}>
                <strong className="font-semibold">{sentence(f.field)}</strong>
                <span className="min-w-0">
                  <ValuePill value={f.from} />
                </span>
                <ChevronRight className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-label="changed to" />
                <span className="min-w-0">
                  <ValuePill value={f.to} />
                </span>
                <span className="text-muted">{showValue(f.from) === showValue(f.to) ? "No change" : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default function ChangeLogPage() {
  // ── View state, kept between visits ──────────────────────────────────────
  const setPageState = usePageStateStore((s) => s.setPageState);
  const getPageState = usePageStateStore((s) => s.getPageState);
  const [view, setView] = useState(NEW_VIEW);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null); // not kept between visits
  const [ready, setReady] = useState(false);

  // A new search or filter starts again from page 1.
  const changeView = (patch) => {
    setView((v) => ({ ...v, page: 1, ...patch }));
    setOpenId(null);
  };

  useEffect(() => {
    const restore = () => {
      const saved = getPageState(PAGE_KEY);
      const next = Object.fromEntries(Object.entries(NEW_VIEW).map(([key, start]) => [key, saved[key] ?? start]));
      setView(next);
      setSearch(next.searchInput);
      setReady(true);
    };
    if (usePageStateStore.persist.hasHydrated()) {
      restore();
      return undefined;
    }
    return usePageStateStore.persist.onFinishHydration(restore);
  }, [getPageState]);

  useEffect(() => {
    if (ready) setPageState(PAGE_KEY, view);
  }, [ready, view, setPageState]);

  usePageScroll(PAGE_KEY);

  const firstSearch = useRef(true);
  useEffect(() => {
    if (!ready) return undefined;
    if (firstSearch.current) {
      firstSearch.current = false;
      return undefined;
    }
    const timer = setTimeout(() => setSearch(view.searchInput), 350);
    return () => clearTimeout(timer);
  }, [ready, view.searchInput]);

  const chooseTime = (timeFilter) => {
    const today = format(new Date(), "yyyy-MM-dd");
    const from = { today, "7d": format(subDays(new Date(), 6), "yyyy-MM-dd") }[timeFilter] || "";
    // "Choose dates" keeps the list as it is until a day is picked.
    changeView({ timeFilter, dateFrom: from, dateTo: from && today });
  };

  // ── Data ─────────────────────────────────────────────────────────────────
  const filters = {
    page: view.page,
    page_size: PAGE_SIZE,
    ...(search.trim() && { search: search.trim() }),
    ...(view.category !== "All" && { category: view.category }),
    ...(view.actorRole !== "All" && { actor_role: view.actorRole.toLowerCase().replace(" ", "_") }),
    ...(view.dateFrom && { date_from: view.dateFrom }),
    ...(view.dateTo && { date_to: view.dateTo }),
  };
  const { data, isLoading, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: () => auditLogApi.getAll(filters),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
  const { data: options } = useQuery({ queryKey: ["audit-log-filters"], queryFn: () => auditLogApi.getFilters() });

  const total = data?.total ?? data?.items?.length ?? 0;
  const nameOf = (actor) => formatDisplayName(actor?.name) || actor?.name || "System";
  const toggle = (id) => setOpenId(openId === id ? null : id);
  const thisYear = new Date().getFullYear();

  const columns = [
    {
      key: "created_at",
      label: "Time",
      width: "w-[13%]",
      render: (value) => {
        const date = toDate(value);
        if (!date) return <span className="text-faint">Not recorded</span>;
        return (
          <span title={format(date, "d MMM yyyy, h:mm:ss a")}>
            <span className="text-muted">{format(date, date.getFullYear() === thisYear ? "d MMM" : "d MMM yyyy")},</span>{" "}
            <strong className="font-semibold">{clock(date)}</strong>
          </span>
        );
      },
    },
    {
      key: "actor",
      label: "Performed by",
      width: "w-[19%]",
      render: (actor) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar src={actor?.avatar_url} name={nameOf(actor)} size="w-[34px] h-[34px] text-[11.2px]" />
          <div className="min-w-0 leading-[1.4]">
            <p className="truncate text-[12.8px] font-semibold" title={nameOf(actor)}>
              {nameOf(actor)}
            </p>
            <p className="truncate text-[11.2px] text-muted">{ROLE_NAMES[actor?.role] || sentence(actor?.role)}</p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      label: "Module",
      width: "w-[12%]",
      render: (category) => {
        const { icon, tone } = MODULES[String(category || "").toLowerCase()] || { icon: Tag, tone: "neutral" };
        return (
          <Badge tone={tone} shape="tag" icon={icon} className="min-w-[74px] justify-center !rounded-[7px] !px-2 !py-0.5 !text-[12px]">
            {sentence(category) || "General"}
          </Badge>
        );
      },
    },
    {
      key: "summary",
      label: "Action",
      width: "w-[31%]",
      render: (summary, row) => {
        const { verb, rest } = auditSummary(summary || row.action, row.subject_name);
        const toneName = auditTone(verb);
        const tone = toneOf(toneName);
        const Icon = ACTION_ICONS[toneName];
        return (
          <div className="flex min-w-0 items-center gap-[9px]">
            <span
              aria-hidden="true"
              className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] ${tone.soft} !border-0`}
            >
              <Icon className="h-[14px] w-[14px]" strokeWidth={2} />
            </span>
            <span className="truncate" title={summary || `${verb} ${rest}`}>
              <strong className={`font-bold ${tone.text}`}>{verb}</strong> {rest}
            </span>
          </div>
        );
      },
    },
    {
      key: "subject_name",
      label: "Record",
      width: "w-[15%]",
      render: (subject, row) => {
        const text =
          formatDisplayName(subject) ||
          subject ||
          row.entity_name ||
          (row.entity_type && `${entityName(row.entity_type)}${row.entity_id != null ? ` #${row.entity_id}` : ""}`);
        if (!text) return <span className="text-faint">None</span>;
        return (
          <span
            title={text}
            className="inline-block max-w-full truncate rounded-[6px] border border-line bg-surface-sunken px-[9px] py-[3px] align-middle"
          >
            {text}
          </span>
        );
      },
    },
    {
      key: "_actions",
      label: "Details",
      width: "w-[10%]",
      render: (_, row) => {
        const open = openId === row.id;
        return (
          <button
            type="button"
            aria-expanded={open}
            onClick={(e) => {
              e.stopPropagation();
              toggle(row.id);
            }}
            className="flex h-8 cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-brand-dark"
          >
            {open ? "Hide details" : "Show more"}
            <ChevronDown className={`h-[14px] w-[14px] transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={2} aria-hidden="true" />
          </button>
        );
      },
    },
  ];

  const customDates = view.timeFilter === "custom";

  return (
    <div className="space-y-4">
      <Tabs label="Roles" items={ROLES} value={view.actorRole} onChange={(actorRole) => changeView({ actorRole })} />

      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar
          size="lg"
          width="w-64 max-w-full"
          clearable
          value={view.searchInput}
          onChange={(searchInput) => changeView({ searchInput })}
          placeholder="Search the log..."
        />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <ChoiceMenu
            icon={Clock}
            name="Time"
            label={customDates && view.dateFrom ? spanText(view.dateFrom, view.dateTo) : undefined}
            options={TIMES}
            value={view.timeFilter}
            active={view.timeFilter !== "all"}
            onChange={chooseTime}
            width={customDates ? 268 : 208}
          >
            {customDates && (
              <RangeCalendar from={view.dateFrom} to={view.dateTo} onChange={({ from, to }) => changeView({ dateFrom: from, dateTo: to })} />
            )}
          </ChoiceMenu>
          <ChoiceMenu
            icon={Tag}
            name="Category"
            options={[
              { value: "All", label: "All categories" },
              ...(options?.categories || []).map((c) => ({ value: c, label: c })),
            ]}
            value={view.category}
            active={view.category !== "All"}
            onChange={(category) => changeView({ category })}
            buttonClassName="min-w-[161px]"
          />
          <FilterButton icon={isFetching ? SpinningRefresh : RefreshCw} chevron={false} onClick={() => refetch()}>
            Refresh
          </FilterButton>
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[50px]"
        minWidth={992}
        className="overflow-hidden"
        columns={columns}
        data={data?.items || []}
        loading={!ready || isLoading || isPlaceholderData}
        skeletonRows={12}
        onRowClick={(row) => toggle(row.id)}
        expandedRowId={openId}
        renderExpandedRow={(row) => <LogDetails log={row} name={nameOf(row.actor)} />}
        currentPage={view.page}
        pageSize={PAGE_SIZE}
        totalItems={total}
        onPageChange={(page) => {
          setView((v) => ({ ...v, page }));
          setOpenId(null);
        }}
        emptyState={{
          title: "Nothing in the log matches",
          description: "Try a different search, time, category or role.",
        }}
      />
    </div>
  );
}
