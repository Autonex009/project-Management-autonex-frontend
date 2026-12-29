/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  ChevronDown,
  Clock,
  Link2,
  Mail,
  MessageSquare,
  Phone,
  Search,
  TrendingUp,
  UserCheck,
  UserX,
  Users2,
} from "lucide-react";
import toast from "react-hot-toast";
import { employeeApi, referralApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import { longDate } from "../components/leaves/leaveFormat";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import DetailField from "../components/ui/DetailField";
import IconButton from "../components/ui/IconButton";
import KpiCard, { KpiDots, KpiGrid, KpiRows, KpiTiles } from "../components/ui/KpiCard";
import SearchBar from "../components/ui/SearchBar";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import { toneOf } from "../components/ui/tones";
import UserAvatar from "../components/ui/UserAvatar";

const PAGE_KEY = "referrals";
const PAGE_SIZE = 5;

// `key` is what the server stores, `tab` the tab name and the "Move to" button.
const STAGES = [
  { key: "pending", tab: "Pending", label: "Pending review", tone: "amber" },
  { key: "reviewing", tab: "Reviewing", label: "Reviewing", tone: "blue" },
  { key: "interview_scheduled", tab: "Interview", label: "Interview", tone: "violet" },
  { key: "hired", tab: "Hired", label: "Hired", tone: "green" },
  { key: "rejected", tab: "Rejected", label: "Rejected", tone: "red" },
];
const TABS = ["All", ...STAGES.map((s) => s.tab)];
const stageOf = (status) => STAGES.find((s) => s.key === status) || { key: status, label: status, tone: "neutral" };

/** The opened row: contact details, notes and the buttons that change the stage. */
const ReferralDetails = ({ referral, isSaving, onMove }) => {
  const [next, setNext] = useState(null);
  const [note, setNote] = useState("");
  const stage = STAGES.find((s) => s.key === next);
  const current = next || referral.status;

  return (
    <div className="flex animate-rise flex-col gap-4 whitespace-normal border-b border-line-soft bg-surface px-5 pb-[18px] pt-4">
      <div className="grid gap-[14px] [grid-template-columns:repeat(auto-fit,minmax(176px,1fr))]">
        <DetailField label="Relationship">{referral.relationship || "Not given"}</DetailField>
        <DetailField label="Department">{referral.department || "Not given"}</DetailField>
        <DetailField label="Phone" icon={Phone}>
          {referral.candidate_phone || "Not given"}
        </DetailField>
        <DetailField label="LinkedIn">
          {referral.candidate_linkedin ? (
            <a
              href={referral.candidate_linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-brand-dark underline hover:text-[#232C94]"
            >
              <Link2 className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              View profile
            </a>
          ) : (
            "Not given"
          )}
        </DetailField>
        <DetailField label="Referrer email" icon={Mail}>
          <span className="truncate" title={referral.referrer_email}>
            {referral.referrer_email || "Not given"}
          </span>
        </DetailField>
      </div>

      {(referral.note || referral.status_note) && (
        <div className="grid gap-[14px] md:grid-cols-2">
          {referral.note && (
            <DetailField label="Note from the referrer">
              <span className="font-medium">{referral.note}</span>
            </DetailField>
          )}
          {referral.status_note && (
            <DetailField label="Status note">
              <span className="font-medium">{referral.status_note}</span>
            </DetailField>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-[7px] border-t border-line pt-[14px]">
        <span className="mr-1 text-[12px] font-semibold text-ink">Move to</span>
        {STAGES.map((s) => {
          const on = s.key === current;
          const tone = toneOf(s.tone);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              disabled={isSaving}
              onClick={() => setNext(s.key === referral.status ? null : s.key)}
              className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-control-sm border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                on ? tone.soft : "border-line bg-white text-ink hover:bg-surface-head"
              }`}
            >
              <i className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
              {s.tab}
            </button>
          );
        })}
      </div>

      {stage && (
        <form
          className="flex flex-wrap items-center gap-[7px]"
          onSubmit={(e) => {
            e.preventDefault();
            onMove(stage.key, note.trim());
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Note for the referrer"
            placeholder="Note for the referrer (optional)"
            className="input !h-8 min-w-[200px] max-w-[440px] flex-1 !text-[12px]"
          />
          <Button type="submit" isLoading={isSaving} loadingText="Saving..." className="!min-h-8 !px-3 !text-[12px]">
            Move to {stage.tab}
          </Button>
          <Button variant="cancel" disabled={isSaving} onClick={() => setNext(null)} className="!min-h-8 !px-3 !text-[12px]">
            Cancel
          </Button>
        </form>
      )}
    </div>
  );
};

const ReferralsPage = () => {
  const queryClient = useQueryClient();
  const setPageState = usePageStateStore((s) => s.setPageState);
  const getPageState = usePageStateStore((s) => s.getPageState);

  const [activeTab, setActiveTab] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null); // not kept between visits
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const restore = () => {
      const saved = getPageState(PAGE_KEY);
      if (TABS.includes(saved.activeTab)) setActiveTab(saved.activeTab);
      if (saved.searchQuery != null) setSearchQuery(saved.searchQuery);
      if (saved.page) setPage(saved.page);
      setReady(true);
    };
    if (usePageStateStore.persist.hasHydrated()) {
      restore();
      return undefined;
    }
    return usePageStateStore.persist.onFinishHydration(restore);
  }, [getPageState]);

  useEffect(() => {
    if (ready) setPageState(PAGE_KEY, { activeTab, searchQuery, page });
  }, [ready, activeTab, searchQuery, page, setPageState]);

  usePageScroll(PAGE_KEY);

  const { data: referrals = [], isLoading } = useQuery({
    queryKey: ["referrals", "admin"],
    queryFn: () => referralApi.getAll(),
    refetchInterval: 60_000,
  });

  // Only the referrer is an employee, so only the referrer can have a photo.
  const { data: employees = [] } = useQuery({
    queryKey: ["employees"],
    queryFn: () => employeeApi.getAll(),
  });
  const photoOf = (id) => employees.find((e) => e.id === id)?.avatar_url;

  const statusMutation = useMutation({
    mutationFn: ({ id, status, note }) => referralApi.updateStatus(id, status, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referrals"] });
      toast.success("Status updated");
      setOpenId(null);
    },
    onError: (err) => toast.error(err.response?.data?.detail || "Failed to update status"),
  });

  const openTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
    setOpenId(null);
  };
  const toggle = (id) => setOpenId(openId === id ? null : id);

  // ── Numbers for the tabs and cards ───────────────────────────────────────
  const count = Object.fromEntries(STAGES.map((s) => [s.key, referrals.filter((r) => r.status === s.key).length]));
  const total = referrals.length;
  const inProgress = count.reviewing + count.interview_scheduled;
  const decided = count.hired + count.rejected;
  const share = (n) => `${total ? Math.round((n / total) * 100) : 0}%`;
  const people = (n) => (n === 1 ? "candidate" : "candidates");

  const term = searchQuery.trim().toLowerCase();
  const target = STAGES.find((s) => s.tab === activeTab)?.key;
  const shown = referrals.filter(
    (r) =>
      (!target || r.status === target) &&
      (!term ||
        [r.candidate_name, r.position_applied, r.referrer_name].some((text) => (text || "").toLowerCase().includes(term))),
  );
  const lastPage = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));

  const columns = [
    {
      key: "candidate_name",
      label: "Candidate",
      width: "w-[28%]",
      render: (name, r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-[37px] w-[37px] shrink-0 place-items-center rounded-[9px] border border-brand-line bg-brand-soft text-[12.8px] font-bold text-brand-dark"
          >
            {(name || "?").charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 leading-[1.4]">
            <p className="truncate text-[12.8px] font-semibold" title={name}>
              {name}
            </p>
            <p className="truncate text-[11.2px] text-muted" title={r.candidate_email}>
              {r.candidate_email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "position_applied",
      label: "Role",
      width: "w-[12%]",
      render: (role) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <Briefcase className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
          <span className="truncate" title={role}>
            {role || "Not given"}
          </span>
        </span>
      ),
    },
    {
      key: "referrer_name",
      label: "Referred by",
      width: "w-[19%]",
      render: (name, r) =>
        name ? (
          <div className="flex min-w-0 items-center gap-2">
            <UserAvatar src={photoOf(r.referrer_id)} name={name} size="w-[27px] h-[27px] text-[9.6px]" />
            <span className="truncate font-semibold" title={name}>
              {name}
            </span>
          </div>
        ) : (
          <span className="text-faint">Not recorded</span>
        ),
    },
    {
      key: "created_at",
      label: "Referred on",
      width: "w-[12%]",
      render: (value) => longDate(value) || <span className="text-faint">Not recorded</span>,
    },
    {
      key: "status",
      label: "Status",
      width: "w-[14%]",
      render: (status) => {
        const stage = stageOf(status);
        return (
          <Badge tone={stage.tone} dot className="min-w-[109px] justify-center !gap-1.5 !px-1 !text-[12px]">
            {stage.label}
          </Badge>
        );
      },
    },
    {
      key: "_actions",
      label: "Actions",
      width: "w-[15%]",
      render: (_, r) => {
        const open = openId === r.id;
        return (
          <div className="flex items-center gap-[7px]">
            <Button aria-expanded={open} onClick={() => toggle(r.id)} className="!min-h-8 !rounded-control-sm !px-3 !text-[12px]">
              Update status
            </Button>
            <IconButton label={`Details for ${r.candidate_name}`} title={open ? "Hide details" : "Show details"} aria-expanded={open} onClick={() => toggle(r.id)}>
              <ChevronDown className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <Tabs
        label="Referral stages"
        softCounts
        items={[
          { key: "All", label: "All", count: total || null },
          ...STAGES.map((s) => ({ key: s.tab, label: s.tab, count: count[s.key] || null })),
        ]}
        value={activeTab}
        onChange={openTab}
      />

      <KpiGrid>
        <KpiCard
          icon={Users2}
          title="Total"
          value={total}
          unit={people(total)}
          sub="referred so far"
          loading={isLoading}
          onClick={() => openTab("All")}
          visual={
            <KpiRows
              rows={[
                { label: "Pending", value: count.pending, tone: "amber" },
                { label: "In progress", value: inProgress, tone: "blue" },
                { label: "Decided", value: decided, tone: "green" },
              ]}
            />
          }
          footer={
            <span>
              <b className="font-bold text-brand-dark">{share(decided)}</b> have a decision
            </span>
          }
        />
        <KpiCard
          icon={Clock}
          tone="amber"
          title="Pending review"
          value={count.pending}
          unit={`of ${total}`}
          sub="awaiting review"
          loading={isLoading}
          onClick={() => openTab("Pending")}
          visual={
            <KpiDots value={count.pending} total={total} columns={14} max={56} label={`${count.pending} of ${total} candidates are waiting`} />
          }
          footer={
            <span>
              <b className="font-bold text-[#8F5200]">{share(count.pending)}</b> of all candidates
            </span>
          }
        />
        <KpiCard
          icon={TrendingUp}
          tone="blue"
          title="In progress"
          value={inProgress}
          unit={people(inProgress)}
          sub="being assessed"
          loading={isLoading}
          onClick={() => openTab("Reviewing")}
          visual={
            <KpiTiles
              minWidth={78}
              tiles={[
                { icon: Search, label: "Reviewing", value: count.reviewing, tone: "blue", onClick: () => openTab("Reviewing") },
                { icon: MessageSquare, label: "Interview", value: count.interview_scheduled, tone: "violet", onClick: () => openTab("Interview") },
              ]}
            />
          }
          footer="Reviewing or interview"
        />
        <KpiCard
          icon={UserCheck}
          tone="green"
          title="Hired"
          value={count.hired}
          unit={people(count.hired)}
          sub="joined by referral"
          loading={isLoading}
          onClick={() => openTab("Hired")}
          visual={
            <KpiTiles
              minWidth={78}
              tiles={[
                { icon: UserCheck, label: "Hired", value: count.hired, tone: "green", onClick: () => openTab("Hired") },
                { icon: UserX, label: "Rejected", value: count.rejected, tone: "red", onClick: () => openTab("Rejected") },
              ]}
            />
          }
          footer={
            <span>
              <b className="font-bold text-[#08664F]">{count.hired}</b> of {decided} {decided === 1 ? "decision was a hire" : "decisions were hires"}
            </span>
          }
        />
      </KpiGrid>

      <SearchBar
        size="lg"
        width="w-64 max-w-full"
        clearable
        value={searchQuery}
        onChange={(value) => {
          setSearchQuery(value);
          setPage(1);
          setOpenId(null);
        }}
        placeholder="Search candidates..."
      />

      <Table
        variant="dashboard"
        rowHeight="h-[52px]"
        minWidth={992}
        className="overflow-hidden"
        columns={columns}
        data={shown}
        loading={isLoading || !ready}
        currentPage={Math.min(page, lastPage)}
        pageSize={PAGE_SIZE}
        onPageChange={(next) => {
          setPage(next);
          setOpenId(null);
        }}
        expandedRowId={openId}
        renderExpandedRow={(r) => (
          <ReferralDetails
            key={r.id}
            referral={r}
            isSaving={statusMutation.isPending}
            onMove={(status, note) => statusMutation.mutate({ id: r.id, status, note })}
          />
        )}
        emptyState={{
          title: term ? "No candidate matches your search" : "No candidates in this stage",
          description: term ? "Try a different name, role or referrer." : "New referrals will appear here.",
        }}
      />
    </div>
  );
};

export default ReferralsPage;
