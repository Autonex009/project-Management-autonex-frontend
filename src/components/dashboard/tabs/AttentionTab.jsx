import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { checkinApi } from "../../../services/api";
import { formatDisplayName } from "../../../utils/displayName";
import toast from "react-hot-toast";

export default function AttentionTab() {
  const [subTab, setSubTab] = useState("unaccounted"); // "unaccounted" | "consecutive" | "habitual"
  const [selectedStreakKey, setSelectedStreakKey] = useState("streak_2_days");
  const [nudgedEmpIds, setNudgedEmpIds] = useState(new Set());
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["checkin-pulse", "attention"],
    queryFn: () => checkinApi.getPulseAttention(),
    staleTime: 30_000,
    refetchInterval: 45_000,
    refetchOnWindowFocus: false,
  });

  const nudgeMutation = useMutation({
    mutationFn: (empId) => checkinApi.nudgeEmployee({ employee_id: empId }),
    onSuccess: (res, empId) => {
      setNudgedEmpIds((prev) => new Set(prev).add(empId));
      toast.success(res?.message || "Check-in reminder sent via Slack!");
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || err?.message || "Failed to send nudge reminder";
      toast.error(msg);
    },
  });

  const nudgeAllMutation = useMutation({
    mutationFn: () => checkinApi.nudgeEmployee({ all_unaccounted: true }),
    onSuccess: (res) => {
      const allIds = (data?.not_checked_in_no_leave?.employees || []).map((e) => e.id);
      setNudgedEmpIds((prev) => {
        const next = new Set(prev);
        allIds.forEach((id) => next.add(id));
        return next;
      });
      toast.success(res?.message || "Check-in reminders sent!");
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || err?.message || "Failed to send bulk nudges";
      toast.error(msg);
    },
  });

  if (isLoading && !data) {
    return (
      <div className="h-56 flex flex-col items-center justify-center space-y-2">
        <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
        <span className="text-[11.5px] text-muted font-medium">Loading attention alerts...</span>
      </div>
    );
  }

  const consecutive = data?.consecutive_misses || {
    streak_2_days: { count: 0, items: [] },
    streak_3_days: { count: 0, items: [] },
    streak_5_plus_days: { count: 0, items: [] },
  };

  const unaccounted = data?.not_checked_in_no_leave || { count: 0, employees: [] };
  const habitual = data?.habitual_late || { count: 0, description: ">3x past 30 days", employees: [] };

  const totalConsecutive =
    (consecutive.streak_2_days?.count || 0) +
    (consecutive.streak_3_days?.count || 0) +
    (consecutive.streak_5_plus_days?.count || 0);

  const selectedStreakGroup = consecutive[selectedStreakKey] || consecutive.streak_2_days;

  return (
    <div className="space-y-2 text-ink">
      {/* Sub-Tab Navigation Switcher (Compact w-fit style) */}
      <div className="seg seg-sm inline-flex items-center bg-surface-track text-[11.5px] font-semibold w-fit">
        <button
          type="button"
          onClick={() => setSubTab("unaccounted")}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md transition-all whitespace-nowrap cursor-pointer ${
            subTab === "unaccounted"
              ? "bg-white text-ink"
              : "text-muted hover:text-ink"
          }`}
        >
          <span>No Check-in</span>
          {unaccounted.count > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#C8263C] text-white text-[9px] font-bold">
              {unaccounted.count}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab("consecutive")}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md transition-all whitespace-nowrap cursor-pointer ${
            subTab === "consecutive"
              ? "bg-white text-ink"
              : "text-muted hover:text-ink"
          }`}
        >
          <span>Consecutive</span>
          {totalConsecutive > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#F2A51F] text-[#2E1D00] text-[9px] font-bold">
              {totalConsecutive}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab("habitual")}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md transition-all whitespace-nowrap cursor-pointer ${
            subTab === "habitual"
              ? "bg-white text-ink"
              : "text-muted hover:text-ink"
          }`}
        >
          <span>Late (&gt;11 AM)</span>
          {habitual.count > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-slate-700 text-white text-[9px] font-bold">
              {habitual.count}
            </span>
          )}
        </button>
      </div>

      {/* VIEW 1: NOT CHECKED IN · NO LEAVE */}
      {subTab === "unaccounted" && (() => {
        const unnudgedEmployees = (unaccounted.employees || []).filter(
          (e) => !nudgedEmpIds.has(e.id) && !e.is_nudged_today && e.slack_user_id
        );
        const unnudgedCount = unnudgedEmployees.length;
        const allAlreadyNudged = unaccounted.employees.length > 0 && unnudgedCount === 0;

        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11.5px] px-0.5">
              <span className="font-semibold text-muted">
                Not Checked In · No Leave
              </span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-rose-600 text-[11.5px]">
                  {unaccounted.count} people
                </span>
                {unaccounted.count > 0 && (
                  allAlreadyNudged ? (
                    <span
                      title="All unaccounted employees have already received their daily reminder (Limit: 1 per day)"
                      className="text-[10.5px] font-semibold text-muted bg-slate-100 px-2 py-0.5 rounded border border-slate-200 cursor-not-allowed select-none"
                    >
                      All Nudged ✓
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => nudgeAllMutation.mutate()}
                      disabled={nudgeAllMutation.isPending}
                      title={`Send check-in reminder to ${unnudgedCount} employee(s) (Limit: 1 per day)`}
                      className="text-[10.5px] font-semibold text-brand-dark underline disabled:opacity-50 cursor-pointer"
                    >
                      {nudgeAllMutation.isPending ? "Sending..." : `Nudge All (${unnudgedCount})`}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* List: 4 items visible, rest on internal scroll */}
            <div className="space-y-1.5 max-h-[225px] overflow-y-auto pr-1">
              {unaccounted.employees.map((emp) => {
                const isNudged = nudgedEmpIds.has(emp.id) || Boolean(emp.is_nudged_today);
                const hasSlack = Boolean(emp.slack_user_id);
                const isPendingThis = nudgeMutation.isPending && nudgeMutation.variables === emp.id;

                let btnLabel = "Nudge";
                let btnTitle = "Send daily check-in reminder via Slack (Limit: 1 per day)";
                let btnClasses = "bg-white text-brand-dark border-line hover:bg-brand-soft cursor-pointer active:scale-95";

                if (isNudged) {
                  btnLabel = "Nudged ✓";
                  btnTitle = "Already nudged today (Limit: 1 nudge per day)";
                  btnClasses = "bg-slate-100 text-muted border-slate-200 cursor-not-allowed";
                } else if (!hasSlack) {
                  btnLabel = "No Slack";
                  btnTitle = "Employee has no linked Slack account";
                  btnClasses = "bg-slate-50 text-muted border-slate-200/60 cursor-not-allowed";
                } else if (isPendingThis) {
                  btnLabel = "Sending...";
                  btnClasses = "bg-indigo-50 text-indigo-600 border-indigo-200 cursor-wait";
                }

                return (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-white px-2 py-[7px] hover:bg-stone-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-[7px] bg-brand-soft text-brand-dark flex items-center justify-center font-bold text-[10.5px] shrink-0">
                        {emp.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-ink truncate" title={emp.name}>
                          {formatDisplayName(emp.name)}
                        </div>
                        <div className="text-[10.5px] text-muted truncate">
                          {emp.designation} · PM: {emp.pm_name}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => nudgeMutation.mutate(emp.id)}
                      disabled={isNudged || !hasSlack || nudgeMutation.isPending}
                      title={btnTitle}
                      className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-lg border transition-all ${btnClasses}`}
                    >
                      {btnLabel}
                    </button>
                  </div>
                );
              })}

              {unaccounted.employees.length === 0 && (
                <div className="text-[11.5px] text-emerald-600 font-semibold text-center py-6 bg-surface rounded-[10px]">
                  ✓ All active employees accounted for today!
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* VIEW 2: CONSECUTIVE MISSES (3 Cards Only: 2d, 3d, 5d+) */}
      {subTab === "consecutive" && (
        <div className="space-y-2">
          {/* 3 Streak selector cards (NO 4th WFH card) */}
          <div className="grid grid-cols-3 gap-2">
            {/* 2 Days */}
            <button
              type="button"
              onClick={() => setSelectedStreakKey("streak_2_days")}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                selectedStreakKey === "streak_2_days"
                  ? "border-brand bg-brand-soft ring-1 ring-brand"
                  : "border-line bg-white hover:border-brand"
              }`}
            >
              <div className="font-mono text-base font-bold text-[#8F5200]">
                {consecutive.streak_2_days?.count || 0}
              </div>
              <div className="text-[10.5px] font-semibold text-muted mt-0.5">2 days</div>
            </button>

            {/* 3 Days */}
            <button
              type="button"
              onClick={() => setSelectedStreakKey("streak_3_days")}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                selectedStreakKey === "streak_3_days"
                  ? "border-brand bg-brand-soft ring-1 ring-brand"
                  : "border-line bg-white hover:border-brand"
              }`}
            >
              <div className="font-mono text-base font-bold text-[#8F5200]">
                {consecutive.streak_3_days?.count || 0}
              </div>
              <div className="text-[10.5px] font-semibold text-muted mt-0.5">3 days</div>
            </button>

            {/* 5+ Days */}
            <button
              type="button"
              onClick={() => setSelectedStreakKey("streak_5_plus_days")}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                selectedStreakKey === "streak_5_plus_days"
                  ? "border-brand bg-brand-soft ring-1 ring-brand"
                  : "border-line bg-white hover:border-brand"
              }`}
            >
              <div className="font-mono text-base font-bold text-[#B01732]">
                {consecutive.streak_5_plus_days?.count || 0}
              </div>
              <div className="text-[10.5px] font-semibold text-muted mt-0.5">5+ days</div>
            </button>
          </div>

          {/* List of employees in this streak: 4 items visible, rest on internal scroll */}
          <div className="space-y-1.5 max-h-[175px] overflow-y-auto pr-1">
            {(selectedStreakGroup?.items || []).map((emp) => (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-white px-2 py-[7px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-[7px] bg-brand-soft text-brand-dark flex items-center justify-center font-bold text-[10.5px] shrink-0">
                    {emp.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-ink truncate" title={emp.name}>
                      {formatDisplayName(emp.name)}
                    </div>
                    <div className="text-[10.5px] text-muted truncate">
                      {emp.designation} · Last seen {emp.last_seen}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                    emp.days >= 5
                      ? "text-rose-600 bg-rose-50 border-rose-200/60"
                      : "text-amber-600 bg-amber-50 border-amber-200/60"
                  }`}
                >
                  • {emp.days} days
                </span>
              </div>
            ))}

            {(selectedStreakGroup?.items || []).length === 0 && (
              <div className="text-[11.5px] text-muted italic text-center py-5 bg-surface rounded-[10px]">
                No employees with this streak.
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: HABITUAL LATE */}
      {subTab === "habitual" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11.5px] px-0.5">
            <span className="font-semibold text-muted">
              Habitual Late · After 11:00 AM
            </span>
            <span className="text-[10.5px] text-muted font-mono">
              {habitual.description}
            </span>
          </div>

          <div className="space-y-1.5 max-h-[225px] overflow-y-auto pr-1">
            {habitual.employees.map((emp) => (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-white px-2 py-[7px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-[7px] bg-brand-soft text-brand-dark flex items-center justify-center font-bold text-[10.5px] shrink-0">
                    {emp.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-ink truncate" title={emp.name}>
                      {formatDisplayName(emp.name)}
                    </div>
                    <div className="text-[10.5px] text-muted truncate">
                      {emp.designation} · {emp.note}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                    emp.late_count >= 5
                      ? "bg-rose-50 text-rose-600 border-rose-200/80"
                      : "bg-amber-50 text-amber-600 border-amber-200/80"
                  }`}
                >
                  • {emp.late_count}× late
                </span>
              </div>
            ))}

            {habitual.employees.length === 0 && (
              <div className="text-[11.5px] text-muted text-center py-6 bg-surface rounded-[10px]">
                No habitual tardiness patterns detected in past 30 days.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
