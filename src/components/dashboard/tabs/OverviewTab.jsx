import React, { useState } from "react";
import { Utensils, Briefcase, Clock, Zap, Smile, Meh, Frown } from "lucide-react";

export default function OverviewTab({ data, loading }) {
  const [hoveredKey, setHoveredKey] = useState(null);

  if (loading && !data) {
    return (
      <div className="h-44 flex flex-col items-center justify-center space-y-2">
        <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-[11px] text-slate-400 font-medium">Loading summary...</span>
      </div>
    );
  }

  const attendance = data?.attendance || {
    effective_percentage: 87.7,
    checked_in: 329,
    expected: 375,
    active: 375,
    on_leave: 12,
    yet_to_check_in: 34,
    late: 0,
  };

  const floor = data?.floor_breakdown || {
    floor_7: 49,
    floor_9: 0,
    floor_15: 132,
    floor_17: 0,
    wfh: 148,
  };

  const averages = data?.averages || {
    target_time: "09:30",
    overall: { time: "09:22" },
    wfo: { count: 181, time: "09:18" },
    wfh: { count: 148, time: "09:27" },
  };

  const mood = data?.mood_pulse || {
    total: 329,
    great: 172,
    okay: 134,
    low: 17,
    stressed: 6,
    canteen: 181,
    tiffins: 0,
  };

  const pct = attendance.effective_percentage || 87.7;
  const lateCount = attendance.late ?? 0;
  const onLeaveCount = attendance.on_leave ?? 12;
  const pendingCount = attendance.yet_to_check_in ?? 34;
  const checkedInCount = attendance.checked_in ?? 329;
  const totalExpected = attendance.expected || attendance.active || 375;

  // Everyone expected today: where they checked in from, then who is still pending.
  const rawSegments = [
    { key: "f15", label: "Floor 15", shortLabel: "F15", count: floor.floor_15 ?? 132, color: "#6370F0" },
    { key: "f17", label: "Floor 17", shortLabel: "F17", count: floor.floor_17 ?? 0, color: "#9FAAF8" },
    { key: "wfh", label: "WFH", shortLabel: "WFH", count: floor.wfh ?? 148, color: "#2733C2" },
    { key: "f7", label: "Floor 7", shortLabel: "F7", count: floor.floor_7 ?? 49, color: "#C6CDFB" },
    { key: "f9", label: "Floor 9", shortLabel: "F9", count: floor.floor_9 ?? 0, color: "#C9CDDB" },
    { key: "pending", label: "Pending", shortLabel: "Pending", count: pendingCount, color: "#F2A51F" },
  ].filter((s) => s.count > 0);
  const segmentTotal = rawSegments.reduce((sum, seg) => sum + seg.count, 0) || 1;

  // People on leave are not expected today, so they show in the middle but not on the ring.
  const activeHoveredSeg = [...rawSegments, { key: "leave", shortLabel: "On leave", count: onLeaveCount }].find(
    (s) => s.key === hoveredKey,
  );

  const radius = 34;
  const circumference = 2 * Math.PI * radius; // ~213.63

  let accumulatedOffset = 0;
  const renderedSegments = rawSegments.map((seg) => {
    const rawLen = (seg.count / segmentTotal) * circumference;
    const gap = rawSegments.length > 1 ? Math.min(1.8, rawLen * 0.25) : 0;
    const strokeLen = Math.max(1.0, rawLen - gap);
    const strokeOffset = -accumulatedOffset;
    accumulatedOffset += rawLen;
    return {
      ...seg,
      strokeLen,
      strokeOffset,
    };
  });

  const moodTotal = mood.total || (mood.great + mood.okay + mood.low + mood.stressed) || 329;
  const moods = [
    { label: "Great", count: mood.great, icon: Zap, color: "#2733C2", bar: "#2733C2" },
    { label: "Okay", count: mood.okay, icon: Smile, color: "#4C5AE0", bar: "#9FAAF8" },
    { label: "Low", count: mood.low, icon: Meh, color: "#9A5B00", bar: "#F2A51F" },
    { label: "Stressed", count: mood.stressed, icon: Frown, color: "#B4293F", bar: "#D12F49" },
  ];

  return (
    <div className="flex flex-1 flex-col justify-between gap-2.5 text-ink">
      <div className="rounded-[13px] border border-line bg-surface px-4 py-[14px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Donut + Middle Attendance */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-[21px] gap-y-3">
            <div
              className="relative shrink-0 flex items-center justify-center cursor-pointer select-none"
              style={{ width: 90, height: 90 }}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 88 88" role="img" aria-label="Check-ins by location">
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  className="text-[#E0E4EF]"
                  strokeWidth="11"
                  stroke="currentColor"
                  fill="transparent"
                />
                {renderedSegments.map((seg) => {
                  const isHovered = hoveredKey === seg.key;
                  return (
                    <circle
                      key={seg.key}
                      cx="44"
                      cy="44"
                      r={radius}
                      stroke={seg.color}
                      strokeWidth={isHovered ? "13" : "11"}
                      strokeDasharray={`${seg.strokeLen} ${circumference - seg.strokeLen}`}
                      strokeDashoffset={seg.strokeOffset}
                      strokeLinecap="butt"
                      fill="transparent"
                      onMouseEnter={() => setHoveredKey(seg.key)}
                      className="transition-all duration-200 ease-out cursor-pointer"
                      style={{
                        opacity: hoveredKey && !isHovered ? 0.6 : 1,
                      }}
                    >
                      <title>{`${seg.label}: ${seg.count} (${Math.round((seg.count / segmentTotal) * 100)}%)`}</title>
                    </circle>
                  );
                })}
              </svg>

              {/* Center Metric inside Donut */}
              <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                {activeHoveredSeg ? (
                  <>
                    <span className="font-mono font-bold text-[13.5px] text-ink leading-tight">
                      {activeHoveredSeg.count}
                    </span>
                    <span className="font-semibold text-[9px] text-muted leading-tight">
                      {activeHoveredSeg.shortLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-bold text-[13.5px] font-mono text-ink leading-tight">
                      {pct}%
                    </span>
                    <span className="font-semibold text-[9px] text-muted leading-tight">
                      checked in
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Attendance Count & 3 Badges */}
            <div className="min-w-0">
              <div className="relative group/checkin inline-block cursor-pointer">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[25px] font-bold font-mono text-ink leading-[1.1]">
                    {checkedInCount}
                  </span>
                  <span className="text-[11.5px] font-mono text-muted">
                    / {totalExpected}
                  </span>
                  <span className="text-[12px] text-muted">
                    checked in
                  </span>
                </div>

                {/* Checked In Breakdown Popover */}
                <div className="absolute left-0 top-full mt-1.5 z-50 hidden group-hover/checkin:flex flex-col gap-1.5 w-60 rounded-xl border border-line bg-white p-2.5 shadow-pop pointer-events-none transition-all text-left">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-stone-100 pb-1 flex justify-between items-center font-bold">
                    <span>Attendance Details</span>
                    <span className="text-blue-600 font-mono">{pct}% Rate</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-indigo-700 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                        Office (WFO)
                      </span>
                      <span className="font-bold text-slate-900 font-mono">
                        {(floor.floor_7 || 0) + (floor.floor_9 || 0) + (floor.floor_15 || 0) + (floor.floor_17 || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Remote (WFH)
                      </span>
                      <span className="font-bold text-slate-900 font-mono">
                        {floor.wfh || 0}
                      </span>
                    </div>
                    <div className="border-t border-stone-100 pt-1 flex items-center justify-between text-slate-500 text-[10.5px]">
                      <span>Active Headcount:</span>
                      <span className="font-mono font-semibold text-slate-700">{attendance.active || totalExpected}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Status Badges: on leave, pending, late */}
              <div className="flex items-center gap-1.5 pt-[9px] flex-wrap">
                {/* On Leave badge with rich hover breakdown popover */}
                <div className="relative group/leave inline-block">
                  <span
                    onMouseEnter={() => setHoveredKey("leave")}
                    onMouseLeave={() => setHoveredKey(null)}
                    className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border px-[9px] py-[2px] text-[11.5px] font-semibold border-[#2733C2]/30 bg-brand-soft text-brand-dark transition-all cursor-pointer ${
                      hoveredKey === "leave" ? "ring-1 ring-brand" : ""
                    }`}
                  >
                    <Briefcase className="h-3 w-3" />
                    <span>{onLeaveCount} on leave</span>
                  </span>

                  {/* Rich hover breakdown popover matching image copy 7.png */}
                  <div className="absolute left-0 top-full mt-1.5 z-50 hidden group-hover/leave:flex flex-col gap-1.5 w-64 rounded-xl border border-line bg-white p-2.5 shadow-pop pointer-events-none transition-all text-left">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-stone-100 pb-1 flex justify-between items-center">
                      <span>Leave Details</span>
                      <span className="font-bold text-amber-700">{attendance.leave_breakdown?.total ?? onLeaveCount} Total</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          Pending
                        </span>
                        <span className="font-bold text-slate-900 font-mono">
                          {attendance.leave_breakdown?.pending ?? Math.round(onLeaveCount / 2)} pending
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Approved
                        </span>
                        <span className="font-bold text-slate-900 font-mono">
                          {attendance.leave_breakdown?.approved ?? (onLeaveCount - Math.round(onLeaveCount / 2))} approved
                        </span>
                      </div>

                      {/* Approved & Checked In */}
                      <div className="border-t border-stone-100 pt-1">
                        <div className="flex items-center justify-between text-indigo-700">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                            Approved & Checked In
                          </span>
                          <span className="font-bold font-mono">
                            {attendance.leave_breakdown?.approved_checked_in ?? 1}
                          </span>
                        </div>
                        {attendance.leave_breakdown?.approved_checked_in_names?.length > 0 && (
                          <div className="text-[10px] text-slate-500 mt-0.5 truncate pl-3">
                            ({attendance.leave_breakdown.approved_checked_in_names.join(", ")})
                          </div>
                        )}
                      </div>

                      {/* Pending & Checked In */}
                      <div className="border-t border-stone-100 pt-1">
                        <div className="flex items-center justify-between text-amber-800">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Pending & Checked In
                          </span>
                          <span className="font-bold font-mono">
                            {attendance.leave_breakdown?.pending_checked_in ?? 0}
                          </span>
                        </div>
                        {attendance.leave_breakdown?.pending_checked_in_names?.length > 0 && (
                          <div className="text-[10px] text-slate-500 mt-0.5 truncate pl-3">
                            ({attendance.leave_breakdown.pending_checked_in_names.join(", ")})
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pending Badge with detail popover */}
                <div className="relative group/pending inline-block">
                  <span
                    onMouseEnter={() => setHoveredKey("pending")}
                    onMouseLeave={() => setHoveredKey(null)}
                    className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border px-[9px] py-[2px] text-[11.5px] font-semibold border-[#6B4100]/30 bg-amber-100 text-[#6B4100] transition-all cursor-pointer ${
                      hoveredKey === "pending" ? "ring-1 ring-[#F2A51F]" : ""
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>{pendingCount} pending</span>
                  </span>

                  {/* Pending Check-in Detail Popover */}
                  <div className="absolute left-0 top-full mt-1.5 z-50 hidden group-hover/pending:flex flex-col gap-1.5 w-60 rounded-xl border border-line bg-white p-2.5 shadow-pop pointer-events-none transition-all text-left">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-stone-100 pb-1 flex justify-between items-center font-bold">
                      <span>Pending Check-ins</span>
                      <span className="text-rose-600 font-mono">{pendingCount} Unaccounted</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          Yet to Check In
                        </span>
                        <span className="font-bold text-slate-900 font-mono">
                          {pendingCount} employees
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          Expected Today
                        </span>
                        <span className="font-bold text-slate-900 font-mono">
                          {totalExpected} total
                        </span>
                      </div>
                      <div className="border-t border-stone-100 pt-1 text-[10px] text-slate-500 leading-snug">
                        Active staff without check-in or approved/pending leave. Check Attention tab to nudge.
                      </div>
                    </div>
                  </div>
                </div>

                <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border px-[9px] py-[2px] text-[11.5px] font-semibold border-[#A3142D]/30 bg-rose-50 text-[#A3142D]">
                  <Clock className="h-3 w-3" />
                  <span>{lateCount} late</span>
                </span>
              </div>
            </div>
          </div>

          {/* Avg Check-in Box on right (with hover popover details) */}
          <div className="relative group shrink-0">
            <div className="flex cursor-pointer flex-col rounded-[11px] border border-line bg-white px-[14px] py-[9px] text-left leading-[1.45]">
              <div className="text-[10px] font-mono font-semibold text-muted">
                AVG CHECK-IN
              </div>
              <div className="text-[11.5px] text-muted">
                Overall
              </div>
              <div className="text-[17.5px] font-bold font-mono text-brand-dark leading-[1.3]">
                {averages.overall?.time || "09:22"}
              </div>
            </div>

            {/* Hover details popover matching user screenshot */}
            <div className="absolute right-0 top-full mt-1.5 z-50 hidden group-hover:flex flex-col gap-2 rounded-xl border border-line bg-white p-3 shadow-pop pointer-events-none transition-all min-w-[285px]">
              <div className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                AVG CHECK-IN
              </div>
              <div className="grid grid-cols-3 divide-x divide-stone-100 pt-0.5">
                <div className="pr-2.5">
                  <div className="text-[11px] text-slate-500 font-medium">Overall</div>
                  <div className="text-base font-bold text-slate-900 tracking-tight mt-0.5 font-mono">
                    {averages.overall?.time || "09:22"}
                  </div>
                </div>
                <div className="px-2.5">
                  <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                    WFO · {averages.wfo?.count ?? ((floor.floor_7 || 0) + (floor.floor_9 || 0) + (floor.floor_15 || 0) + (floor.floor_17 || 0))}
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight mt-0.5 font-mono">
                    {averages.wfo?.time || "09:18"}
                  </div>
                </div>
                <div className="pl-2.5">
                  <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                    WFH · {averages.wfh?.count ?? floor.wfh}
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight mt-0.5 font-mono">
                    {averages.wfh?.time || "09:27"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] text-muted">
        {[
          ["F7", floor.floor_7, "#C6CDFB"],
          ["F9", floor.floor_9, "#C9CDDB"],
          ["F15", floor.floor_15, "#6370F0"],
          ["F17", floor.floor_17, "#9FAAF8"],
          ["WFH", floor.wfh, "#2733C2"],
        ].map(([label, count, color]) => (
          <span key={label} className="flex items-center gap-[5px]">
            <i className="h-2 w-2 rounded-full" style={{ background: color }} />
            {label} <strong className="font-bold text-ink">{count}</strong>
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between font-mono text-[10px] font-semibold text-muted">
          <span>MOOD PULSE</span>
          <span>{moodTotal} RESPONSES</span>
        </div>

        <div aria-hidden="true" className="flex h-[9px] gap-[2px] overflow-hidden rounded-[5px]">
          {moods.map((m) => m.count > 0 && <div key={m.label} style={{ flex: `${m.count} 1 0`, background: m.bar }} />)}
        </div>

        <div className="flex flex-wrap justify-between gap-x-[11px] gap-y-[5px]">
          <div className="flex flex-wrap gap-x-3 gap-y-[5px]">
            {moods.map(({ label, count, icon: Icon, color }) => (
              <span key={label} className="flex items-center gap-[5px] text-[11.5px] text-ink-soft">
                <Icon className="h-3 w-3" style={{ color }} strokeWidth={2} aria-hidden="true" />
                {label} <strong className="font-mono text-[10.5px] font-bold text-ink">{count}</strong>
              </span>
            ))}
          </div>
          <span className="flex items-center gap-[5px] font-mono text-[10.5px] font-semibold text-ink">
            <Utensils className="h-[13px] w-[13px] text-muted" strokeWidth={2} aria-hidden="true" />
            {mood.canteen ?? 181} office & lunch
          </span>
        </div>
      </div>
    </div>
  );
}
