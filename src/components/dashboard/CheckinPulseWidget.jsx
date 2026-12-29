/* eslint-disable react/prop-types */
import { Suspense, lazy } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, LayoutGrid, Clock, AlertCircle } from "lucide-react";
import { checkinApi } from "../../services/api";
import OverviewTab from "./tabs/OverviewTab";
import CardHead, { segmentItem, segmentTrack } from "./CardHead";

// Code-split secondary tabs
const TimingTab = lazy(() => import("./tabs/TimingTab"));
const AttentionTab = lazy(() => import("./tabs/AttentionTab"));

function TabLoadingFallback() {
  return (
    <div className="h-44 flex flex-col items-center justify-center space-y-2">
      <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      <span className="text-[11px] text-slate-400 font-medium">Loading view...</span>
    </div>
  );
}

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutGrid },
  { key: "timing", label: "Timing", icon: Clock },
  { key: "attention", label: "Attention", icon: AlertCircle },
];

export default function CheckinPulseWidget({ className = "" }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("pulseTab") || "overview";

  const handleTabChange = (tab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === "overview") {
        next.delete("pulseTab");
      } else {
        next.set("pulseTab", tab);
      }
      return next;
    });
  };

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ["checkin-pulse", "overview"],
    queryFn: () => checkinApi.getPulseOverview(),
    staleTime: 30_000,
    refetchInterval: 45_000,
    refetchOnWindowFocus: false,
  });

  const attentionBadgeCount = overview?.attention_badge_count || 25;

  return (
    <section
      className={`animate-rise flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-[14px] border border-line bg-white p-[14px] text-ink ${className}`}
    >
      <CardHead icon={CalendarCheck} title="Check-in summary" subtitle="Today">
        <div className={segmentTrack}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleTabChange(t.key)}
                className={segmentItem(isActive)}
              >
                <Icon className="h-[11px] w-[11px] shrink-0" strokeWidth={2} aria-hidden="true" />
                {t.label}
                {t.key === "attention" && (
                  <span className="rounded-[7px] bg-[#C8263C] px-1.5 text-[10.5px] font-bold text-white">
                    {attentionBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </CardHead>

      {/* Tab Body */}
      <div className="flex flex-1 flex-col justify-between">
        {activeTab === "overview" && (
          <OverviewTab data={overview} loading={overviewLoading} />
        )}

        {activeTab === "timing" && (
          <Suspense fallback={<TabLoadingFallback />}>
            <TimingTab />
          </Suspense>
        )}

        {activeTab === "attention" && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AttentionTab />
          </Suspense>
        )}
      </div>
    </section>
  );
}
