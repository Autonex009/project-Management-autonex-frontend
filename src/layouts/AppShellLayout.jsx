import { Outlet } from "react-router-dom";
import { Menu, PanelLeft, Sparkle } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import NotificationBell from "../components/NotificationBell";
import PortalSwitcher from "../components/PortalSwitcher";
import Breadcrumbs from "../components/ui/Breadcrumbs";
import Logo from "../components/ui/Logo";
import ChatWidget from "../components/chat/ChatWidget";
import { checkinApi } from "../services/api";
import { todayCheckinKey, useTodayCheckin } from "../hooks/useTodayCheckin";
import useCheckinStore from "../store/useCheckinStore";
import { CalendarCheck, LogOut, CheckCircle2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button";
import ConfirmDialog from "../components/ui/ConfirmDialog";

const MAX_WIDTH = 400;

/**
 * Shared admin / employee shell.
 * Portal-specific behaviour is passed in via props so existing differences are preserved.
 */
export default function AppShellLayout({
  storageKeyPrefix,          // "admin" | "employee"
  SidebarComponent,
  sidebarProps,
  breadcrumbTrail,
  homeHref,
  homeLabel = "Autonex",
  filterDashboardCrumb = false, // Admin filters /admin/dashboard out of items
  normalizeLightMode = false,   // Admin only today
  chatRole,                     // "admin" | undefined (Employee has no role prop today)
  outerBgClass = "bg-canvas",
  contentWrapperClass = "w-full space-y-5",
  sidebarWidth = 212,           // starting width, and the narrowest it can be dragged
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [peek, setPeek] = useState(false);
  const [width, setWidth] = useState(sidebarWidth);
  const widthRef = useRef(sidebarWidth);

  const openCheckin = useCheckinStore(state => state.open);

  const { data: checkinStatus } = useTodayCheckin(
    // only check if user is an employee
    (() => {
      try {
        const u = JSON.parse(localStorage.getItem("user") || "{}");
        return Boolean(u?.employee_id) && !u?.must_change_password;
      } catch {
        return false;
      }
    })(),
  );

  const queryClient = useQueryClient();
  const [showCheckoutConfirm, setShowCheckoutConfirm] = useState(false);

  const checkoutMutation = useMutation({
    mutationFn: () => checkinApi.checkOut({}),
    onSuccess: (updatedCheckin) => {
      toast.success("Checked out successfully! Shift logged for weekly compensation.", {
        id: "checkout-toast",
        icon: "🚪",
      });
      setShowCheckoutConfirm(false);
      // Zero-Network Cache Surgery: patch client RAM cache immediately
      queryClient.setQueryData(todayCheckinKey(), (old) => {
        if (!old) return old;
        return {
          ...old,
          checkin: updatedCheckin,
        };
      });
      queryClient.invalidateQueries({ queryKey: ["weekly-compensation"] });
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Failed to check out. Please try again.";
      toast.error(typeof msg === "string" ? msg : "Check-out failed", { id: "checkout-toast" });
    },
  });

  const formatDuration = (inTime, outTime) => {
    if (!inTime || !outTime) return "";
    const diffMs = new Date(outTime).getTime() - new Date(inTime).getTime();
    if (diffMs <= 0) return "0h 00m";
    const totalMin = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    const savedCollapsed = localStorage.getItem(`${storageKeyPrefix}-sidebar-collapsed`);
    if (savedCollapsed === "true") setCollapsed(true);

    const savedWidth = parseInt(
      localStorage.getItem(`${storageKeyPrefix}-sidebar-width`),
      10,
    );
    if (!Number.isNaN(savedWidth) && savedWidth !== 256) {
      const clamped = Math.min(MAX_WIDTH, Math.max(sidebarWidth, savedWidth));
      widthRef.current = clamped;
      setWidth(clamped);
    } else {
      widthRef.current = sidebarWidth;
      setWidth(sidebarWidth);
    }
  }, [storageKeyPrefix, sidebarWidth]);

  useEffect(() => {
    if (normalizeLightMode) {
      document.documentElement.classList.remove("dark");
    }
  }, [normalizeLightMode]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(`${storageKeyPrefix}-sidebar-collapsed`, String(next));
      if (next) setPeek(false);
      return next;
    });
  };

  const startResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = widthRef.current;
    let moved = false;

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 3) moved = true;
      const w = Math.min(MAX_WIDTH, Math.max(sidebarWidth, startW + dx));
      widthRef.current = w;
      setWidth(w);
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (!moved) {
        toggleCollapsed();
      } else {
        localStorage.setItem(
          `${storageKeyPrefix}-sidebar-width`,
          String(widthRef.current),
        );
      }
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  };

  const closeOverlays = () => {
    setSidebarOpen(false);
    setPeek(false);
  };

  const mergedSidebarProps = {
    ...sidebarProps,
    onNavigate: () => {
      closeOverlays();
      sidebarProps?.onNavigate?.();
    },
  };

  const breadcrumbItems = filterDashboardCrumb
    ? breadcrumbTrail.filter((item) => item.key !== "/admin/dashboard")
    : breadcrumbTrail;

  return (
    <div className={`h-screen flex font-sans overflow-hidden ${outerBgClass} text-ink`}>
      {!collapsed && (
        <div className="hidden lg:block shrink-0" style={{ width }}>
          <SidebarComponent {...mergedSidebarProps} />
        </div>
      )}

      {collapsed && (
        <div
          className="hidden lg:block fixed left-0 top-0 h-full w-2.5 z-40"
          onMouseEnter={() => setPeek(true)}
        />
      )}
      {collapsed && peek && (
        <div
          className="hidden lg:block fixed left-2 top-2 bottom-2 z-50 rounded-[14px] overflow-hidden border border-line shadow-dialog bg-canvas animate-fade-in"
          style={{ width }}
          onMouseLeave={() => setPeek(false)}
        >
          <SidebarComponent {...mergedSidebarProps} />
        </div>
      )}

      <div
        className={`lg:hidden fixed inset-y-0 left-0 z-50 w-[218px] bg-canvas transition-transform duration-300 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarComponent {...mergedSidebarProps} />
      </div>
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-[rgba(13,18,48,.55)]"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden m-2 lg:my-2.5 lg:mr-1.5 lg:ml-2.5 rounded-[14px] border border-line bg-page">
        {!collapsed && (
          <div
            onMouseDown={startResize}
            title="Drag to resize · Click to collapse"
            className="hidden lg:block absolute left-0 inset-y-0 w-2 cursor-col-resize z-30 border-l-2 border-transparent hover:border-brand/70 transition-colors duration-150"
          />
        )}

        <header className="shrink-0 flex items-center justify-between gap-2.5 px-4 py-1.5 sm:px-[18px] border-b border-line">
          <div className="flex items-center gap-2 sm:gap-[9px] min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Open menu"
              className="grid h-[29px] w-[29px] shrink-0 place-items-center rounded-control-sm text-muted hover:bg-surface-head hover:text-ink lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={toggleCollapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-[29px] w-[29px] shrink-0 place-items-center rounded-control-sm text-muted transition-colors hover:bg-surface-head hover:text-ink lg:grid"
            >
              <PanelLeft className="w-5 h-5" />
            </button>
            <Breadcrumbs
              items={breadcrumbItems}
              homeHref={homeHref}
              homeLabel={homeLabel}
              homeIcon={<Logo size={16} />}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {checkinStatus && !checkinStatus.already_checked_in && (
              <button
                onClick={openCheckin}
                className="flex h-8 items-center gap-2 whitespace-nowrap rounded-control-sm border border-amber-200 bg-amber-50 px-[11px] text-[12.5px] font-semibold text-[#6B4100] transition-colors hover:bg-amber-100"
                title="You haven't checked in for today yet"
              >
                <CalendarCheck className="w-[14px] h-[14px]" />
                <span className="hidden sm:inline">Pending Check-in</span>
              </button>
            )}
            {/* Weekend / Holiday Shift Check-Out (Pillar 1) */}
            {checkinStatus && checkinStatus.already_checked_in && checkinStatus.is_weekend_or_holiday && (
              <>
                {!checkinStatus.checkin?.checked_out_at ? (
                  <Button
                    size="sm"
                    variant="warning"
                    onClick={() => setShowCheckoutConfirm(true)}
                    className="!h-8 !rounded-control-sm !px-[11px] !text-[12.5px]"
                    title="Check out from today's weekend/holiday shift"
                  >
                    <LogOut className="w-[14px] h-[14px]" />
                    <span>Check Out</span>
                  </Button>
                ) : (
                  <div
                    className="flex h-8 items-center gap-2 whitespace-nowrap rounded-[10px] border border-emerald-200 bg-emerald-100 px-[11px] text-[12.5px] font-semibold text-emerald-800"
                    title={`Checked out at ${formatTime(checkinStatus.checkin.checked_out_at)}`}
                  >
                    <CheckCircle2 className="w-[14px] h-[14px]" />
                    <span className="hidden sm:inline">
                      Checked Out ({formatDuration(checkinStatus.checkin.checked_in_at, checkinStatus.checkin.checked_out_at)})
                    </span>
                    <span className="sm:hidden">Checked Out</span>
                  </div>
                )}
              </>
            )}
            <PortalSwitcher />
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("open-chat-widget"));
              }}
              className="flex h-8 cursor-pointer items-center gap-2 whitespace-nowrap rounded-control-sm border border-line bg-white px-2.5 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-head sm:px-4"
              title="Ask Autonex AI"
            >
              <Sparkle className="h-[14px] w-[14px] text-brand" aria-hidden="true" />
              <span className="hidden sm:inline">Ask AI</span>
              <span className="sr-only sm:hidden">Ask AI</span>
            </button>
            <NotificationBell />
          </div>
        </header>

        <main className="relative flex-1 overflow-auto px-[clamp(12px,1.6vw,24px)] pb-[14px] pt-[12px]">
          <div className={contentWrapperClass}>
            <Outlet />
          </div>
        </main>
      </div>

      {chatRole !== undefined ? (
        <ChatWidget role={chatRole} />
      ) : (
        <ChatWidget />
      )}

      {/* Weekend Check-Out Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showCheckoutConfirm}
        onClose={() => setShowCheckoutConfirm(false)}
        onConfirm={() => checkoutMutation.mutate()}
        title="Confirm Shift Check-Out"
        message="Are you sure you want to check out from today's weekend/holiday shift?"
        details="This will record your check-out time and automatically calculate your payable shift hours for weekly compensation."
        confirmText="Check Out Now"
        variant="warning"
        isPending={checkoutMutation.isPending}
      />
    </div>
  );
}