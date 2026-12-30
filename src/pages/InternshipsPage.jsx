/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CalendarDays, CheckCircle2, Clock } from "lucide-react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import toast from "react-hot-toast";
import { Glyph } from "../components/employee/dashParts";
import DecideModal from "../components/internships/DecideModal";
import RemindersModal, { daysBefore } from "../components/internships/RemindersModal";
import SetDateModal from "../components/internships/SetDateModal";
import { KINDS, daysColour, daysLeft, daysWords, longDate, problemText, shortDate, todayIST } from "../components/internships/internshipParts";
import Button from "../components/ui/Button";
import Dropdown from "../components/ui/Dropdown";
import ExportButton from "../components/ui/ExportButton";
import KpiCard, { KpiGrid, KpiRows } from "../components/ui/KpiCard";
import SearchBar from "../components/ui/SearchBar";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import UserAvatar from "../components/ui/UserAvatar";
import { employeeApi, internshipApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore";
import useScrollStore from "../store/useScrollStore";
import { formatDisplayName } from "../utils/displayName";
import { downloadExcelFile } from "../utils/excelDownload";

const PAGE_SIZE = 10;
const STATES = ["due", "due_soon", "on_track", "no_date"];

const PILLS = {
  due: ["bell", "Send extension", "bg-[#FCE8EB] text-[#A3142D]"],
  due_soon: ["clock", "Due soon", "bg-[#FFF3DB] text-[#6B4100]"],
  on_track: ["checkCircle", "On track", "bg-[#DFF4EB] text-[#075A44]"],
  no_date: ["cal", "No end date", "bg-[#F1EBFE] text-[#5230B0]"],
  full_time: ["checkCircle", "Full-time", "bg-[#DFF4EB] text-[#075A44]"],
  end: ["checkCircle", "Ending", "bg-[#EEF0F6] text-[#414863]"],
};

const stepsDone = (decision) => decision.steps.filter(Boolean).length;

function ReminderPill({ row }) {
  // With all formalities done, only the date is left to wait for.
  const settled = row.decision && row.decision.kind !== "extend" && stepsDone(row.decision) === 3;
  const [icon, label, colours] = PILLS[settled ? row.decision.kind : row.state];
  return (
    <span className={`inline-flex h-[25.6px] items-center gap-[5.6px] rounded-[8px] pl-2 pr-[9.6px] text-[12px] font-semibold ${colours}`}>
      <Glyph name={icon} size={12.8} />
      {label}
    </span>
  );
}

const Segment = ({ grow, filled, track, bar }) => (
  <span className={`block h-[6.4px] min-w-0 overflow-hidden rounded-[4px] ${track}`} style={{ flex: `${grow} 1 0` }}>
    <span className={`block h-full rounded-[4px] ${bar}`} style={{ width: `${filled}%` }} />
  </span>
);

/** Start to end as a bar that fills up to today; an extension is a second, amber part. */
function Period({ row }) {
  const { start_date: start, first_end_date: first, end_date: end, extended, note } = row;
  const hint = note ? `Note: ${note}` : undefined;
  const startLabel = <span className="text-muted">{start ? shortDate(start) : "No start date"}</span>;
  if (!end) {
    return (
      <div title={hint} className="flex items-center gap-[9.6px] pr-[17.6px] text-[11.2px]">
        {startLabel}
        <span aria-hidden="true" className="flex-1 border-t-2 border-dashed border-[#A9B0C6]" />
        <span className="font-semibold text-[#5230B0]">Date missing</span>
      </div>
    );
  }
  const between = (a, b) => differenceInCalendarDays(parseISO(b), parseISO(a));
  const today = todayIST();
  const filled = (a, b) => {
    const span = a ? between(a, b) : 0;
    if (span <= 0) return today >= b ? 100 : 0;
    return Math.max(0, Math.min(100, (between(a, today) / span) * 100));
  };
  const original = first || end;
  const one = start ? Math.max(1, between(start, original)) : 1;
  // A short extension still gets enough room for its date.
  const two = extended ? Math.max(start ? between(original, end) : 0, one * 0.3) : 0;
  const words = `${start ? longDate(start) : "No start date"} to ${longDate(original)}${extended ? `, extended to ${longDate(end)}` : ""}`;
  return (
    <div title={hint ? `${words}. ${hint}` : words} className="pr-[17.6px]">
      <div aria-hidden="true" className="flex gap-[2.4px]">
        <Segment grow={one} filled={filled(start, original)} track="bg-[#DDE1FB]" bar="bg-brand" />
        {extended && <Segment grow={two} filled={filled(original, end)} track="bg-[#FBE7C2]" bar="bg-[#E39A17]" />}
      </div>
      <div className="mt-[5.6px] flex gap-[2.4px] text-[11.2px]">
        <span className="flex min-w-0 justify-between gap-2" style={{ flex: `${one} 1 0` }}>
          {startLabel}
          <span className="font-medium">{shortDate(original)}</span>
        </span>
        {extended && (
          <span className="min-w-0 text-right font-semibold text-[#8F5200]" style={{ flex: `${two} 1 0` }}>
            {shortDate(end)}
          </span>
        )}
      </div>
    </div>
  );
}

function NextStep({ decision }) {
  if (!decision) return <span className="text-[12px] font-semibold text-[#5D657F]">Not decided</span>;
  const kind = KINDS[decision.kind];
  return (
    <div className="max-w-[102px]" title={`${kind.dateLabel}: ${longDate(decision.date)}`}>
      <span className="flex justify-between gap-1.5 text-[12px] font-semibold" style={{ color: kind.dark }}>
        {kind.row}
        <span className="font-medium text-muted">{stepsDone(decision)}/3</span>
      </span>
      <span aria-hidden="true" className="mt-[5.6px] flex gap-[3.2px]">
        {kind.steps.map((step, i) => (
          <i key={step} className="h-[4.8px] flex-1 rounded-[2.4px]" style={{ background: i < stepsDone(decision) ? kind.solid : "#E1E5F0" }} />
        ))}
      </span>
    </div>
  );
}

const BigIcon = ({ name, className }) => (
  <span className={`grid h-[59px] w-[59px] shrink-0 place-items-center rounded-2xl ${className}`}>
    <Glyph name={name} size={26} />
  </span>
);

/** Interns by end date, and what HR decided for each. Managers and leads get it `readOnly`, with their own interns. */
export default function InternshipsPage({ readOnly = false }) {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const listPath = readOnly ? "/pm/my-team" : pathname.replace("/internships", "/employees");
  // The Employees page remembers its last filters, which could hide the person.
  const forgetFilters = () => {
    const pages = usePageStateStore.getState();
    pages.setPageState("employees", { statusParam: null });
    pages.clearPage("employees:active");
    useScrollStore.getState().setScrollPosition("employees:active", 0);
  };
  const state = STATES.includes(params.get("state")) ? params.get("state") : "all";
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [designation, setDesignation] = useState("");
  const [order, setOrder] = useState("asc");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null); // { window: "decide" | "date" | "reminders", intern }
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const showState = (next) => {
    setParams(next === "all" ? {} : { state: next }, { replace: true });
    setPage(1);
  };

  const filters = {
    ...(state !== "all" && { state }),
    ...(search && { search }),
    ...(designation && { designation }),
    order,
  };
  const list = useQuery({
    queryKey: ["internships", "list", readOnly, filters, page],
    queryFn: () => internshipApi.list({ ...filters, page, page_size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const summary = useQuery({ queryKey: ["internships", "summary", readOnly], queryFn: internshipApi.summary });
  const reminders = useQuery({
    queryKey: ["internships", "reminders"],
    queryFn: internshipApi.getReminders,
    enabled: !readOnly,
  });

  const { items = [], total = 0 } = list.data || {};
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    // A decision can empty the last page.
    if (list.data && !list.isPlaceholderData && page > lastPage) setPage(lastPage);
  }, [list.data, list.isPlaceholderData, page, lastPage]);

  const close = () => setOpen(null);
  const refresh = () => {
    ["internships", "employees", "employees-paginated", "employee-stats", "employee-profile", "dashboard-kpis"].forEach((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    );
  };
  const done = (message) => {
    toast.success(message);
    close();
    refresh();
  };
  const failed = (fallback) => (err) => toast.error(problemText(err, fallback));

  const decide = useMutation({
    mutationFn: ({ id, body }) => internshipApi.decide(id, body),
    onSuccess: (res, { body }) => done(body.kind === "extend" && res.status === "done" ? `Extended to ${longDate(body.date)}` : "Decision saved"),
    onError: failed("Could not save the decision"),
  });
  const clear = useMutation({
    mutationFn: internshipApi.clearDecision,
    onSuccess: () => done("Decision cleared"),
    onError: failed("Could not clear the decision"),
  });
  const setDate = useMutation({
    mutationFn: ({ id, date }) => employeeApi.update(id, { internship_end_date: date }),
    onSuccess: () => done("End date saved"),
    onError: failed("Could not save the date"),
  });
  const saveReminders = useMutation({
    mutationFn: internshipApi.saveReminders,
    onSuccess: (saved) => {
      queryClient.setQueryData(["internships", "reminders"], saved);
      toast.success("Reminders saved");
      close();
    },
    onError: failed("Could not save the reminders"),
  });

  const exportExcel = async () => {
    setExporting(true);
    await downloadExcelFile(() => internshipApi.exportExcel(filters), `internships_${todayIST()}.xlsx`);
    setExporting(false);
  };

  const s = summary.data;
  const loading = !s;
  const card = (key) => ({ loading, onClick: () => showState(state === key ? "all" : key), active: state === key });
  const ahead = s?.ahead || {};

  const columns = [
    {
      key: "name",
      label: "Employee",
      width: "w-[21%]",
      render: (_, row) => (
        <div className="flex items-center gap-[10.4px]">
          <span className="relative shrink-0">
            <UserAvatar src={row.avatar_url} name={formatDisplayName(row.name)} size="h-[35.2px] w-[35.2px] text-[12px]" rounded="rounded-[11.2px]" imgClassName="ring-0" fallbackClassName="bg-brand-soft text-brand-dark font-bold ring-0" />
            <i title="Active" className="absolute -bottom-[2.4px] -right-[2.4px] h-[9px] w-[9px] rounded-full border-[1.6px] border-white bg-[#0B7D62]" />
          </span>
          <div className="min-w-0 leading-[1.4]">
            <Link
              to={listPath}
              state={{ showEmployee: row.employee_id }}
              onClick={forgetFilters}
              title={row.name}
              className="block truncate text-[12.8px] font-semibold text-ink transition-colors hover:text-brand-dark hover:underline"
            >
              {formatDisplayName(row.name)}
            </Link>
            <div title={row.email} className="truncate text-[12px] text-muted">{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: "designation",
      label: "Designation",
      width: "w-[13%]",
      render: (value) => (
        <div className="leading-[1.4]">
          <span title={value} className="block truncate text-[12px] font-medium">{value || "Not set"}</span>
          <span className="text-[11.2px] text-muted">Intern, active</span>
        </div>
      ),
    },
    {
      key: "end",
      label: (
        <span className="flex items-center pr-[17.6px]">
          Internship period
          <span className="ml-auto flex gap-[11.2px] text-[10.4px] font-medium text-muted">
            {[["bg-brand", "Original"], ["bg-[#E39A17]", "Extension"]].map(([colour, label]) => (
              <span key={label} className="flex items-center gap-[4.8px]">
                <i className={`h-[4.8px] w-[11.2px] rounded-[2.4px] ${colour}`} />
                {label}
              </span>
            ))}
          </span>
        </span>
      ),
      width: "w-[25%]",
      render: (_, row) => <Period row={row} />,
    },
    {
      key: "end_date",
      label: (
        <button
          type="button"
          aria-label={order === "asc" ? "Show the latest end date first" : "Show the earliest end date first"}
          onClick={() => {
            setOrder(order === "asc" ? "desc" : "asc");
            setPage(1);
          }}
          className="flex items-center gap-[5.6px] font-semibold"
        >
          Ends on
          <Glyph name="sort" size={12.8} className="text-brand" />
        </button>
      ),
      width: "w-[11.5%]",
      render: (value) => {
        const left = daysLeft(value);
        const colour = daysColour(left);
        return (
          <div className="leading-[1.4]">
            <strong className="block text-[12.8px] font-bold" style={value ? undefined : { color: colour }}>{value ? longDate(value) : "Not set"}</strong>
            <span className="text-[11.2px] font-medium" style={{ color: colour }}>{daysWords(left)}</span>
          </div>
        );
      },
    },
    { key: "state", label: "Reminder", width: "w-[12.5%]", render: (_, row) => <ReminderPill row={row} /> },
    { key: "decision", label: "Next step", width: "w-[10%]", render: (value) => <NextStep decision={value} /> },
    !readOnly && {
      key: "actions",
      label: "Actions",
      width: "w-[8.5%]",
      render: (_, row) => {
        const missing = !row.end_date && !row.decision;
        const label = missing ? "Set date" : row.decision ? "Update" : "Decide";
        const urgent = row.state === "due" && !row.decision;
        return (
          <button
            type="button"
            aria-label={`${label}, ${formatDisplayName(row.name)}`}
            onClick={() => setOpen({ window: missing ? "date" : "decide", intern: row })}
            className={`h-[33.6px] w-[73.6px] rounded-[8.8px] border text-[12px] font-semibold transition-colors ${urgent ? "border-brand bg-brand text-white hover:bg-brand-dark" : "border-[#B9C1F7] bg-white text-brand-dark hover:bg-brand-soft"}`}
          >
            {label}
          </button>
        );
      },
    },
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Tabs
        label="Interns by end date"
        value={state}
        onChange={showState}
        items={[
          { key: "all", label: "All interns", count: s?.total },
          { key: "due", label: "Due", count: s?.due },
          { key: "due_soon", label: "Due soon", count: s?.due_soon },
          { key: "on_track", label: "On track", count: s?.on_track },
          { key: "no_date", label: "No end date", count: s?.no_date },
        ]}
      />

      {summary.isError ? (
        <p className="rounded-control border border-line bg-white px-4 py-3 text-[12.8px] text-[#A3142D]">
          The totals did not load.{" "}
          <button type="button" className="font-semibold underline" onClick={() => summary.refetch()}>Try again</button>
        </p>
      ) : (
        <KpiGrid>
          <KpiCard
            {...card("due")}
            icon={AlertCircle}
            tone="red"
            title="Send extension"
            value={s?.due}
            unit={s?.due === 1 ? "intern" : "interns"}
            sub="past the end date"
            visual={<KpiRows rows={[{ label: "Over 30 days", value: s?.overdue.over_30, tone: "red" }, { label: "Up to 30 days", value: s?.overdue.up_to_30, tone: "amber" }]} />}
            footer={<span><b className="text-ink">{s?.total ? Math.round((s.due / s.total) * 100) : 0}%</b> of all interns, still active</span>}
          />
          <KpiCard
            {...card("due_soon")}
            icon={Clock}
            tone="amber"
            title="Due soon"
            value={s?.due_soon}
            unit={s?.due_soon === 1 ? "intern" : "interns"}
            sub="7 days or less left"
            visual={<BigIcon name="bell" className="bg-[#FFF3DB] text-[#B86400]" />}
            footer={s?.next_end_date ? <span>Decide by <b className="text-ink">{format(parseISO(s.next_end_date), "d MMMM")}</b></span> : <span>Nothing to decide this week</span>}
          />
          <KpiCard
            {...card("on_track")}
            icon={CheckCircle2}
            tone="green"
            title="On track"
            value={s?.on_track}
            unit={s?.on_track === 1 ? "intern" : "interns"}
            sub="8 days or more left"
            visual={
              <KpiRows
                rows={[
                  { label: "8 to 15 days", value: ahead["8_15"], tone: "amber" },
                  { label: "16 to 30 days", value: ahead["16_30"], tone: "blue" },
                  { label: ahead.over_60 ? "Over 30 days" : "31 to 60 days", value: ahead["31_60"] + ahead.over_60, tone: "green" },
                ]}
              />
            }
            footer={<span><b className="text-ink">{s?.extended}</b> of {s?.total} were extended before</span>}
          />
          <KpiCard
            {...card("no_date")}
            icon={CalendarDays}
            tone="violet"
            title="No end date"
            value={s?.no_date}
            unit={s?.no_date === 1 ? "intern" : "interns"}
            sub={s?.no_date === 1 ? "needs a date" : "need a date"}
            visual={<BigIcon name="cal" className="bg-[#F1EBFE] text-[#5230B0]" />}
            footer={<span>They get <b className="text-ink">no reminder</b> until a date is set</span>}
          />
        </KpiGrid>
      )}

      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar size="lg" width="w-56 max-w-full" clearable value={typed} onChange={setTyped} placeholder="Search interns..." />
        {!readOnly && (
          <>
            <Button size="lg" disabled={!reminders.data} onClick={() => setOpen({ window: "reminders" })}>
              <Glyph name="bell" size={14.4} />
              Set reminders
            </Button>
            {reminders.data && (
              <span className="flex items-center gap-[6.4px] text-[12px] text-muted">
                <i aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[#0B7D62]" />
                On, {daysBefore(reminders.data.days)}
              </span>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <ExportButton variant="icon" onClick={exportExcel} isExporting={exporting} disabled={!total} label="Download interns" title="Download these interns as Excel (.xlsx)" />
          <Dropdown
            className="w-[190px]"
            value={designation}
            onChange={(value) => {
              setDesignation(value);
              setPage(1);
            }}
            options={[{ value: "", label: "All designations" }, ...(s?.designations || [])]}
            placeholder="All designations"
          />
        </div>
      </div>

      {list.isError ? (
        <div className="rounded-2xl border border-line bg-white px-5 py-12 text-center text-[12.8px] text-muted">
          <p className="mb-3">{problemText(list.error, "The interns did not load.")}</p>
          <Button onClick={() => list.refetch()}>Try again</Button>
        </div>
      ) : (
        <Table
          columns={columns}
          data={items}
          getRowId={(row) => row.employee_id}
          loading={list.isPending}
          skeletonRows={PAGE_SIZE}
          currentPage={page}
          pageSize={PAGE_SIZE}
          totalItems={total}
          onPageChange={setPage}
          rowHeight="h-[59px]"
          minWidth={1072}
          emptyState={{
            title: "No interns here",
            description: search || designation ? "Nobody matches your search." : readOnly ? "None of your team's interns are in this list." : "Nobody is in this list right now.",
          }}
          footer={total > 0 && total <= PAGE_SIZE && (
            <p className="px-[13px] py-[11px] text-[13px] text-muted sm:px-[20px]">Showing {total === 1 ? 1 : `1-${total}`} of {total}</p>
          )}
        />
      )}

      {open?.window === "decide" && (
        <DecideModal
          intern={open.intern}
          saving={decide.isPending || clear.isPending}
          onClose={close}
          onSave={(body) => decide.mutate({ id: open.intern.employee_id, body })}
          onClear={() => clear.mutate(open.intern.employee_id)}
        />
      )}
      {open?.window === "date" && (
        <SetDateModal
          intern={open.intern}
          saving={setDate.isPending}
          onClose={close}
          onSave={(date) => setDate.mutate({ id: open.intern.employee_id, date })}
          onDecide={() => setOpen({ window: "decide", intern: open.intern })}
        />
      )}
      {open?.window === "reminders" && (
        <RemindersModal
          settings={reminders.data}
          example={formatDisplayName(items[0]?.name) || "An intern"}
          saving={saveReminders.isPending}
          onClose={close}
          onSave={(draft) => saveReminders.mutate(draft)}
        />
      )}
    </div>
  );
}
