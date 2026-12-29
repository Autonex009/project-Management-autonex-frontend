import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { checkinApi } from "../../../services/api";

export default function TimingTab() {
  const [selectedBucketId, setSelectedBucketId] = useState("after_11");

  const { data, isLoading } = useQuery({
    queryKey: ["checkin-pulse", "timing"],
    queryFn: () => checkinApi.getPulseTiming(),
    staleTime: 30_000,
    refetchInterval: 45_000,
    refetchOnWindowFocus: false,
  });

  if (isLoading && !data) {
    return (
      <div className="h-56 flex flex-col items-center justify-center space-y-2">
        <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
        <span className="text-[11.5px] text-muted font-medium">Loading check-in distribution...</span>
      </div>
    );
  }

  const buckets = data?.buckets || [
    { id: "before_8", label: "<8", total: 0, wfo: 0, wfh: 0, is_late: false },
    { id: "8_9", label: "8-9", total: 0, wfo: 0, wfh: 0, is_late: false },
    { id: "9_10", label: "9-10", total: 0, wfo: 0, wfh: 0, is_late: false },
    { id: "10_11", label: "10-11", total: 0, wfo: 0, wfh: 0, is_late: false },
    { id: "after_11", label: "11+", total: 0, wfo: 0, wfh: 0, is_late: true },
  ];

  const maxTotal = Math.max(...buckets.map((b) => b.total), 1);
  const selectedBucket = buckets.find((b) => b.id === selectedBucketId) || buckets[buckets.length - 1];

  const formatBucketTimeTitle = (bucket) => {
    if (!bucket) return "";
    if (bucket.id === "before_8") return "Before 8:00 AM";
    if (bucket.id === "8_9") return "8:00 - 9:00 AM";
    if (bucket.id === "9_10") return "9:00 - 10:00 AM";
    if (bucket.id === "10_11") return "10:00 - 11:00 AM";
    if (bucket.id === "after_11") return "After 11:00 AM";
    return bucket.label;
  };

  return (
    <div className="space-y-2 text-ink">
      {/* Header with Title and WFO / WFH Legend */}
      <div className="flex items-center justify-between text-[10.5px] font-mono font-semibold text-muted">
        <span>Check-ins by Hour</span>
        <div className="flex items-center gap-3 font-medium text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#6370F0]" /> WFO
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2733C2]" /> WFH
          </span>
        </div>
      </div>

      {/* Stacked Histogram Chart with Explicit Height Container */}
      <div className="rounded-[13px] border border-line bg-surface p-3">
        <div className="h-28 flex items-end justify-between gap-2 px-1">
          {buckets.map((bucket) => {
            const isSelected = bucket.id === selectedBucketId;
            // Height ratio normalized between 8% and 100%
            const heightPct = Math.max(8, Math.round((bucket.total / maxTotal) * 100));
            const wfoRatio = bucket.total > 0 ? bucket.wfo / bucket.total : 0.8;
            const wfhRatio = 1 - wfoRatio;

            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => setSelectedBucketId(bucket.id)}
                className="group flex-1 h-full flex flex-col justify-end items-center gap-1 cursor-pointer"
              >
                {/* Total count badge above bar */}
                <span
                  className={`text-[11.5px] font-bold tabular-nums transition-colors ${
                    bucket.is_late
                      ? "text-rose-600"
                      : isSelected
                      ? "text-ink"
                      : "text-muted"
                  }`}
                >
                  {bucket.total}
                </span>

                {/* Bar Track Container (Guaranteed height) */}
                <div className="w-full max-w-[42px] h-[78px] flex items-end justify-center">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-md overflow-hidden flex flex-col-reverse transition-all duration-300 ${
                      isSelected
                        ? "ring-2 ring-brand ring-offset-1"
                        : "opacity-85 group-hover:opacity-100"
                    }`}
                  >
                    {/* WFO bottom portion */}
                    <div
                      style={{ height: `${wfoRatio * 100}%` }}
                      className={`w-full bg-[#6370F0]`}
                    />
                    {/* WFH top portion */}
                    <div
                      style={{ height: `${wfhRatio * 100}%` }}
                      className={`w-full bg-[#2733C2]`}
                    />
                  </div>
                </div>

                {/* Bucket label */}
                <span
                  className={`text-[11.5px] font-medium transition-colors ${
                    isSelected ? "font-bold text-brand-dark" : "text-muted"
                  }`}
                >
                  {bucket.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Bucket Detail Banner */}
      <div className="rounded-[10px] border border-line bg-white px-2.5 py-2 flex items-center justify-between text-[11.5px] font-semibold">
        <div className="text-ink">
          {formatBucketTimeTitle(selectedBucket)} ·{" "}
          <span className="font-bold text-ink">{selectedBucket?.total} people</span>
        </div>
        <div className="text-muted font-medium">
          WFO <span className="font-bold text-ink">{selectedBucket?.wfo}</span> · WFH{" "}
          <span className="font-bold text-ink">{selectedBucket?.wfh}</span>
        </div>
      </div>

      {/* Employee List for Selected Hour: 4 items visible, rest scrollable */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-[11.5px] px-0.5">
          <span className="font-semibold text-muted">
            Arrivals ({selectedBucket?.employees?.length || 0})
          </span>
          <span className="text-[10.5px] text-muted font-mono">
            Tap any bar to switch
          </span>
        </div>

        <div className="space-y-1.5 max-h-[195px] overflow-y-auto pr-1">
          {(selectedBucket?.employees || []).map((emp) => (
            <div
              key={emp.id}
              className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-white px-2 py-[7px] hover:bg-stone-50/60 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-[7px] bg-brand-soft text-brand-dark flex items-center justify-center font-bold text-[10.5px] shrink-0">
                  {emp.initials}
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-ink truncate">
                    {emp.name}
                  </div>
                  <div className="text-[10.5px] text-muted truncate">
                    {emp.designation || "Employee"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11.5px] font-mono font-semibold text-muted">
                  {emp.time}
                </span>
                <span
                  className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                    emp.work_mode === "WFO"
                      ? "text-[#3442D9] bg-[#EEF0FC] border-brand-line"
                      : "text-brand-dark bg-brand-soft border-brand-line"
                  }`}
                >
                  {emp.work_mode} {emp.office_floor ? `· F${emp.office_floor}` : ""}
                </span>
              </div>
            </div>
          ))}

          {(!selectedBucket?.employees || selectedBucket.employees.length === 0) && (
            <div className="text-[11.5px] text-muted text-center py-6 bg-surface rounded-[10px]">
              No check-ins recorded in this time window.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
