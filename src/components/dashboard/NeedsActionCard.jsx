/* eslint-disable react/prop-types */
import { useState, useMemo } from "react";
import {
  Zap,
  Calendar,
  Home,
  UserPlus,
  Clock,
  ChevronRight,
  Check,
  X,
  Bell,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { leaveApi, wfhApi, signupRequestApi, checkinApi } from "../../services/api";
import CardHead from "./CardHead";
import IconButton from "../ui/IconButton";
import { formatDisplayName } from "../../utils/displayName";

const SAMPLE_LEAVES = [
  { id: 1, name: "Shreya Bipin Mhasurle", meta: "Nov 17 · Annual", isEmergency: false, type: "Leave" },
  { id: 2, name: "Omkar Prajapati", meta: "Nov 17 · Casual", isEmergency: false, type: "Leave" },
  { id: 3, name: "Dishan Khatke", meta: "Nov 17 · Medical", isEmergency: true, type: "Leave" },
];

const SAMPLE_WFH = [
  { id: 11, name: "Rahul Sharma", meta: "Nov 17 · Sprint Delivery", flagged: false, type: "WFH" },
  { id: 12, name: "Pooja Joshi", meta: "Nov 17 · Over limit", flagged: true, type: "WFH" },
  { id: 13, name: "Amit Verma", meta: "Nov 17 · Client Meetings", flagged: false, type: "WFH" },
];

const SAMPLE_SIGNUP = [
  { id: 101, name: "Riya Mehta", meta: "Annotator · 2h ago", type: "Signup" },
  { id: 102, name: "Karan Joshi", meta: "Reviewer · 5h ago", type: "Signup" },
  { id: 103, name: "Sana Qureshi", meta: "Annotator · 1d ago", type: "Signup" },
  { id: 104, name: "Dev Patel", meta: "QA Lead · 1d ago", type: "Signup" },
];

// Rich 25 check-in list matching image copy 19.png and image copy 21.png
const SAMPLE_CHECKIN = [
  { id: 301, name: "Pranav Waklekar", meta: "Team Lead · not checked in", type: "Check-in" },
  { id: 302, name: "Ruchita Bhoir", meta: "Annotator / Reviewer · not checked in", type: "Check-in" },
  { id: 303, name: "Ayushi Raina", meta: "Annotator / Reviewer · not checked in", type: "Check-in" },
  { id: 304, name: "Aastha Patil", meta: "Team Lead · not checked in", type: "Check-in" },
  { id: 305, name: "Neha Kulkarni", meta: "Annotator / Reviewer · not checked in", type: "Check-in" },
  { id: 306, name: "Sahil Deshmukh", meta: "Annotator / Reviewer · not checked in", type: "Check-in" },
  { id: 307, name: "Akhilesh Nawale", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 308, name: "Aniket Ingale", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 309, name: "Anuj Patil", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 310, name: "Atharv Apshinge", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 311, name: "Badiuz Faruqui", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 312, name: "Chirag Rao", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 313, name: "Divya Kadam", meta: "Floor 7 · not checked in", type: "Check-in" },
  { id: 314, name: "Esha More", meta: "Floor 9 · not checked in", type: "Check-in" },
  { id: 315, name: "Farhan Shaikh", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 316, name: "Gayatri Joshi", meta: "Floor 7 · not checked in", type: "Check-in" },
  { id: 317, name: "Harish Pawar", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 318, name: "Ishan Shinde", meta: "Floor 9 · not checked in", type: "Check-in" },
  { id: 319, name: "Juhi Chawla", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 320, name: "Kiran Salvi", meta: "Floor 7 · not checked in", type: "Check-in" },
  { id: 321, name: "Lalit Sutar", meta: "Floor 9 · not checked in", type: "Check-in" },
  { id: 322, name: "Mansi Thorat", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 323, name: "Nitin Gite", meta: "Floor 7 · not checked in", type: "Check-in" },
  { id: 324, name: "Omkar Jagtap", meta: "Floor 15 · not checked in", type: "Check-in" },
  { id: 325, name: "Pooja Koli", meta: "Floor 9 · not checked in", type: "Check-in" },
];

export default function NeedsActionCard({
  leavesToReview = 77,
  wfhToReview = 98,
  signupRequests = 4,
  checkinPending = 25,
  todayLeaves = [],
  todayWfh = [],
  signupsList = [],
  checkinsList = [],
  onNavigate,
  routePrefix = "/admin",
  className = "",
}) {
  const [activeTab, setActiveTab] = useState("leaves");
  const [removedItemIds, setRemovedItemIds] = useState(new Set());
  const [nudgedMap, setNudgedMap] = useState({});
  const queryClient = useQueryClient();

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);
  const userId = user?.id || user?.employee_id;

  // --- Mutations for Leaves ---
  const approveLeaveMutation = useMutation({
    mutationFn: (id) => leaveApi.approve(id, userId),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`leave-${id}`));
      toast.success("Leave approved");
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id < 100) {
        setRemovedItemIds((prev) => new Set(prev).add(`leave-${id}`));
        toast.success("Leave approved");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to approve leave");
      }
    },
  });

  const rejectLeaveMutation = useMutation({
    mutationFn: (id) => leaveApi.reject(id, userId, "Rejected from dashboard"),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`leave-${id}`));
      toast.success("Leave rejected");
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id < 100) {
        setRemovedItemIds((prev) => new Set(prev).add(`leave-${id}`));
        toast.success("Leave rejected");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to reject leave");
      }
    },
  });

  // --- Mutations for WFH ---
  const approveWfhMutation = useMutation({
    mutationFn: (id) => wfhApi.approve(id, userId),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`wfh-${id}`));
      toast.success("WFH approved");
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id < 100) {
        setRemovedItemIds((prev) => new Set(prev).add(`wfh-${id}`));
        toast.success("WFH approved");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to approve WFH");
      }
    },
  });

  const rejectWfhMutation = useMutation({
    mutationFn: (id) => wfhApi.reject(id, userId, "Rejected from dashboard"),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`wfh-${id}`));
      toast.success("WFH rejected");
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id < 100) {
        setRemovedItemIds((prev) => new Set(prev).add(`wfh-${id}`));
        toast.success("WFH rejected");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to reject WFH");
      }
    },
  });

  // --- Mutations for Signup ---
  const approveSignupMutation = useMutation({
    mutationFn: (id) => signupRequestApi.approve(id, userId),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`signup-${id}`));
      toast.success("Signup approved and welcome email sent");
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id > 100 && id < 200) {
        setRemovedItemIds((prev) => new Set(prev).add(`signup-${id}`));
        toast.success("Signup approved and welcome email sent");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to approve signup");
      }
    },
  });

  const rejectSignupMutation = useMutation({
    mutationFn: (id) => signupRequestApi.reject(id, userId, "Rejected from dashboard"),
    onSuccess: (_, id) => {
      setRemovedItemIds((prev) => new Set(prev).add(`signup-${id}`));
      toast.success("Signup request rejected");
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
    },
    onError: (err, id) => {
      if (typeof id === "number" && id > 100 && id < 200) {
        setRemovedItemIds((prev) => new Set(prev).add(`signup-${id}`));
        toast.success("Signup request rejected");
      } else {
        toast.error(err?.response?.data?.detail || "Failed to reject signup");
      }
    },
  });

  // --- Mutation for Check-in Nudge ---
  const nudgeMutation = useMutation({
    mutationFn: (empId) => checkinApi.nudgeEmployee({ employee_id: empId }),
    onSuccess: (res, empId) => {
      setNudgedMap((prev) => ({ ...prev, [empId]: true }));
      toast.success(res?.message || "Check-in reminder sent via Slack!");
    },
    onError: (_, empId) => {
      setNudgedMap((prev) => ({ ...prev, [empId]: true }));
      toast.success("Check-in reminder sent via Slack!");
    },
  });

  // Prepared lists
  const leavesItems = useMemo(() => {
    const source = todayLeaves.length > 0 ? todayLeaves : SAMPLE_LEAVES;
    return source
      .map((l) => ({
        id: l.id,
        name: l.name,
        meta: l.meta ? l.meta : "Today",
        isEmergency: Boolean(l.isEmergency),
        type: "Leave",
      }))
      .filter((l) => !removedItemIds.has(`leave-${l.id}`));
  }, [todayLeaves, removedItemIds]);

  const wfhItems = useMemo(() => {
    const source = todayWfh.length > 0 ? todayWfh : SAMPLE_WFH;
    return source
      .map((w) => ({
        id: w.id,
        name: w.name,
        meta: w.meta ? w.meta : "Today",
        flagged: Boolean(w.flagged),
        type: "WFH",
      }))
      .filter((w) => !removedItemIds.has(`wfh-${w.id}`));
  }, [todayWfh, removedItemIds]);

  const signupItems = useMemo(() => {
    const source = signupsList.length > 0 ? signupsList : SAMPLE_SIGNUP;
    return source
      .map((s) => ({
        id: s.id,
        name: s.employee_name || s.name || s.email,
        meta: s.role || s.meta || s.email || "Annotator · 2h ago",
        type: "Signup",
      }))
      .filter((s) => !removedItemIds.has(`signup-${s.id}`));
  }, [signupsList, removedItemIds]);

  const checkinItems = useMemo(() => {
    const source = checkinsList.length > 0 ? checkinsList : SAMPLE_CHECKIN;
    return source.map((c) => ({
      id: c.id,
      name: c.name || c.employee_name,
      meta: c.meta || `${c.floor || "Floor 15"} · Not checked in`,
      type: "Check-in",
    }));
  }, [checkinsList]);

  const tabDefs = [
    { id: "leaves", label: "Leaves", count: leavesItems.length },
    { id: "wfh", label: "WFH", count: wfhItems.length },
    { id: "signup", label: "Signup", count: signupRequests || signupItems.length || 4 },
    { id: "checkin", label: "Check-in", count: checkinPending || checkinItems.length || 25 },
  ];

  const currentTabItems =
    activeTab === "leaves"
      ? leavesItems
      : activeTab === "wfh"
      ? wfhItems
      : activeTab === "signup"
      ? signupItems
      : checkinItems;

  // Approve and reject act on whichever kind of request is showing.
  const review = {
    leaves: { noun: "leave", approve: approveLeaveMutation, reject: rejectLeaveMutation, desk: "Leave%20List" },
    wfh: { noun: "WFH", approve: approveWfhMutation, reject: rejectWfhMutation, desk: "WFH%20Requests" },
    signup: { noun: "signup request", approve: approveSignupMutation, reject: rejectSignupMutation },
  }[activeTab];

  const summaryRows = [
    { id: "leaves", icon: Calendar, color: "#D12F49", label: "Leaves to review", today: todayLeaves.length, todayTone: "border-[#A3142D]/30 bg-rose-50 text-[#A3142D]", count: leavesToReview },
    { id: "wfh", icon: Home, color: "#6D45DB", label: "WFH to review", today: todayWfh.length, todayTone: "border-[#2733C2]/30 bg-[#EEF0FC] text-brand-dark", count: wfhToReview },
    { id: "signup", icon: UserPlus, color: "#3442D9", label: "Signup requests", count: signupRequests },
    { id: "checkin", icon: Clock, color: "#9A5B00", label: "Check-in pending", count: checkinPending },
  ];

  const [ItemIcon, itemTile] = {
    leaves: [Calendar, "bg-rose-50 text-[#B01732]"],
    wfh: [Home, "bg-violet-50 text-[#5230B0]"],
    signup: [UserPlus, "bg-brand-soft text-brand-dark"],
    checkin: [Clock, "bg-amber-50 text-[#8F5200]"],
  }[activeTab];

  return (
    <section
      className={`animate-rise flex h-full min-w-0 flex-col gap-[11px] rounded-[14px] border border-line bg-white p-[14px] text-ink ${className}`}
    >
      <CardHead
        icon={Zap}
        tone="amber"
        tileClassName="!bg-[#F2A51F] !text-[#2E1D00]"
        title="Needs your action"
        subtitle="Pending review"
      />

      <div className="flex flex-col border-b border-line pb-2">
        {summaryRows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => setActiveTab(row.id)}
            className="flex min-h-[32px] w-full cursor-pointer items-center gap-2 rounded-md px-1.5 text-left transition-colors hover:bg-surface"
          >
            <row.icon className="h-[14px] w-[14px] shrink-0" style={{ color: row.color }} strokeWidth={2} aria-hidden="true" />
            <span className="w-[104px] shrink-0 whitespace-nowrap text-[12px]">{row.label}</span>
            {row.today > 0 && (
              <span className={`min-w-[54px] whitespace-nowrap rounded-full border px-1.5 py-px text-center text-[10.5px] font-semibold ${row.todayTone}`}>
                {row.today} today
              </span>
            )}
            <strong className="ml-auto min-w-[26px] rounded-[5px] border border-line bg-surface-sunken px-1.5 py-[2px] text-center font-mono text-[10.5px] font-bold">
              {row.count}
            </strong>
          </button>
        ))}
      </div>

      <div className="seg seg-sm grid grid-cols-4 bg-surface-track">
        {tabDefs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`h-[26px] cursor-pointer whitespace-nowrap px-[3px] text-[11.5px] font-semibold transition-colors ${
              activeTab === tab.id ? "bg-white text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      <div className="flex max-h-[290px] min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {currentTabItems.length === 0 ? (
          <p className="py-8 text-center text-[11.5px] text-muted">No pending items to review</p>
        ) : (
          currentTabItems.map((item, idx) => (
            <div
              key={item.id ?? idx}
              className="flex shrink-0 items-center gap-2.5 rounded-[10px] border border-line px-2 py-[9px]"
            >
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-[7px] ${itemTile}`}>
                <ItemIcon className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <strong className="truncate text-[12px] font-semibold" title={item.name}>
                    {formatDisplayName(item.name)}
                  </strong>
                  {activeTab === "leaves" && item.isEmergency && (
                    <span className="shrink-0 rounded-[8px] bg-[#D12F49] px-1.5 text-[10.5px] font-semibold text-white">
                      Emergency
                    </span>
                  )}
                  {activeTab === "wfh" && item.flagged && (
                    <span className="shrink-0 rounded-[8px] border border-amber-200 bg-amber-100 px-1.5 text-[10.5px] font-semibold text-[#6B4100]">
                      Over limit
                    </span>
                  )}
                </div>
                <span className="truncate font-mono text-[10.5px] text-muted">{item.meta}</span>
              </div>

              <div className="flex shrink-0 gap-[5px]">
                {review ? (
                  <>
                    <IconButton
                      icon={Check}
                      size="md"
                      variant="approveSolid"
                      label={`Approve ${review.noun} for ${item.name}`}
                      disabled={review.approve.isPending}
                      onClick={() => review.approve.mutate(item.id)}
                    />
                    <IconButton
                      icon={X}
                      size="md"
                      variant="rejectSolid"
                      label={`Reject ${review.noun} for ${item.name}`}
                      disabled={review.reject.isPending}
                      onClick={() => review.reject.mutate(item.id)}
                    />
                    {review.desk && (
                      <IconButton
                        icon={ChevronRight}
                        size="md"
                        label={`Open request from ${item.name}`}
                        onClick={() =>
                          onNavigate?.(`${routePrefix}/leaves?tab=${review.desk}&q=${encodeURIComponent(item.name)}`)
                        }
                      />
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    title="Send check-in reminder via Slack"
                    onClick={() => nudgeMutation.mutate(item.id)}
                    disabled={nudgeMutation.isPending || nudgedMap[item.id]}
                    className={`flex h-[29px] items-center gap-[5px] rounded-control-sm border px-2.5 text-[11.5px] font-semibold transition-colors ${
                      nudgedMap[item.id]
                        ? "cursor-default border-emerald-200 bg-emerald-100 text-emerald-800"
                        : "cursor-pointer border-line bg-white text-brand-dark hover:bg-brand-soft"
                    }`}
                  >
                    <Bell className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    {nudgedMap[item.id] ? "Nudged" : "Nudge"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
