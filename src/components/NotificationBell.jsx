import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CheckCheck,
  Calendar,
  FileText,
  CheckCircle2,
  XCircle,
  Info,
  Trash2,
  UserPlus,
  Clock,
} from "lucide-react";
import { notificationApi } from "../services/api";
import { formatDistanceToNow } from "date-fns";

const TYPE_CONFIG = {
  leave_applied: {
    icon: FileText,
    bg: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  leave_approved: {
    icon: CheckCircle2,
    bg: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  leave_rejected: {
    icon: XCircle,
    bg: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  wfh_applied: {
    icon: FileText,
    bg: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  wfh_approved: {
    icon: CheckCircle2,
    bg: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  wfh_rejected: {
    icon: XCircle,
    bg: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  signup_request: {
    icon: UserPlus,
    bg: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  signup_approved: {
    icon: CheckCircle2,
    bg: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  employee_converted: {
    icon: CheckCircle2,
    bg: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  internship_ending: {
    icon: Clock,
    bg: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  referral: {
    icon: UserPlus,
    bg: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  perf_submitted: {
    icon: FileText,
    bg: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  perf_pm_submitted: {
    icon: FileText,
    bg: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  },
};

const getNotificationConfig = (type) => {
  return (
    TYPE_CONFIG[type] || {
      icon: Info,
      bg: "bg-surface-sunken text-ink border border-line",
    }
  );
};

const getNotificationRoute = (notification, userRole) => {
  const type = notification.type;
  const title = notification.title || "";

  if (
    type === "leave_applied" ||
    type === "leave_approved" ||
    type === "leave_rejected" ||
    type === "wfh_applied" ||
    type === "wfh_approved" ||
    type === "wfh_rejected"
  ) {
    if (userRole === "admin") {
      return "/admin/leaves";
    } else if (userRole === "pm") {
      // If it starts with "New " or contains "request from", it's a team leave request that needs approval.
      // Otherwise (e.g. "Leave request submitted", "Leave approved", "Leave declined", etc.) it's their own leave.
      if (title.startsWith("New ") || title.includes("request from")) {
        return "/pm/leaves";
      }
      return "/pm/my-leaves";
    } else {
      return "/employee/leaves";
    }
  }

  if (type === "signup_request" || type === "signup_approved") {
    if (userRole === "admin") {
      return "/admin/signup-requests";
    }
  }

  if (type === "employee_converted") {
    if (userRole === "employee") {
      return "/employee/profile";
    }
  }

  if (type === "internship_ending") {
    const portal = { admin: "admin", hr: "hr", pm: "pm", team_lead: "pm" }[userRole];
    if (portal) return `/${portal}/internships`;
  }

  if (type === "referral") {
    if (userRole === "admin") {
      return "/admin/referrals";
    } else if (userRole === "employee") {
      return "/employee/referrals";
    }
  }

  // Employee self-eval submitted -> PM reviews on their performance page.
  if (type === "perf_submitted") {
    if (userRole === "pm") return "/pm/performance";
    if (userRole === "admin") return "/admin/performance";
  }

  // PM self-eval submitted -> admin approves on the Performance page (PM Approvals tab).
  if (type === "perf_pm_submitted") {
    if (userRole === "admin") return "/admin/performance";
  }

  // Fallback routes based on role
  if (userRole === "admin") return "/admin/dashboard";
  if (userRole === "pm") return "/pm/dashboard";
  return "/employee/dashboard";
};

const NotificationBell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  const didMountRef = useRef(false);
  const queryClient = useQueryClient();

  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState({});
  const [role, setRole] = useState("employee");

  useEffect(() => {
    setMounted(true);
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setRole(localStorage.getItem("role") || parsed.role || "employee");
      } catch (e) {
        console.error("Failed to parse user from localStorage", e);
      }
    }
  }, []);

  const userId = user.id;

  // Event-driven (no polling): React Query refetches on mount + tab refocus; we add
  // refetch-on-navigation and refetch-on-open below. Cuts the constant 15s drumbeat.
  const { data: bellData = { unread_count: 0, latest: [] }, refetch } = useQuery({
    queryKey: ["notifications", userId],
    queryFn: () => notificationApi.getUnreadSummary(),
    enabled: !!userId && mounted,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  // Refetch when the route changes (skip the initial mount — the query already fetches then)
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (userId) refetch();
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const notifications = bellData.latest || [];
  const unreadCount = bellData.unread_count;
  const readCount = notifications.filter((n) => n.is_read).length; // Approximated from latest

  const markReadMutation = useMutation({
    mutationFn: (id) => notificationApi.markRead(id, userId),
    onSuccess: () => queryClient.invalidateQueries(["notifications", userId]),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(userId),
    onSuccess: () => queryClient.invalidateQueries(["notifications", userId]),
  });

  const clearReadMutation = useMutation({
    mutationFn: () => notificationApi.clearRead(userId),
    onSuccess: () => queryClient.invalidateQueries(["notifications", userId]),
  });

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (!mounted || !userId) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() =>
          setOpen((o) => {
            const next = !o;
            if (next && userId) refetch();
            return next;
          })
        }
        className={`relative grid h-8 w-8 place-items-center rounded-control-sm border bg-white text-ink transition-colors hover:bg-surface-head cursor-pointer ${
          open ? "border-brand" : "border-line"
        }`}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={open}
      >
        <Bell className="h-[14px] w-[14px]" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -right-1.5 rounded-[8px] bg-[#C8263C] px-[5px] text-[10px] font-bold leading-[1.45] text-white"
          >
            <span>{unreadCount > 9 ? "9+" : unreadCount}</span>
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] sm:w-[344px] bg-white rounded-2xl shadow-pop border border-line z-50 flex flex-col max-h-[448px] overflow-hidden animate-scale-in">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-line bg-surface">
            <div>
              <h3 className="text-[13.5px] font-semibold text-ink">
                Notifications
              </h3>
              {unreadCount > 0 ? (
                <p className="text-[11.5px] font-semibold text-brand-dark">
                  {unreadCount} unread
                </p>
              ) : (
                <p className="text-[11.5px] text-muted">
                  All caught up
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllReadMutation.mutate()}
                  className="flex h-9 items-center gap-[5px] rounded-control border border-brand-line bg-brand-soft px-2.5 text-[11.5px] font-semibold text-brand-dark transition-colors hover:bg-indigo-100"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Mark all read</span>
                </button>
              )}
              {readCount > 0 && (
                <button
                  onClick={() => clearReadMutation.mutate()}
                  className="flex h-9 items-center gap-[5px] rounded-control border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink transition-colors hover:text-[#A3142D] hover:border-rose-200 hover:bg-rose-50"
                  title="Clear all read notifications"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear read</span>
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="overflow-y-auto flex-1 divide-y divide-line-soft max-h-[344px]">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center text-slate-400">
                <div className="w-[37px] h-[37px] rounded-[8px] bg-brand-soft flex items-center justify-center mb-3">
                  <Calendar className="w-[18px] h-[18px] text-brand" />
                </div>
                <h4 className="text-[13px] font-semibold text-ink">
                  No notifications yet
                </h4>
                <p className="text-[12.5px] text-muted mt-1 max-w-[224px] leading-normal">
                  We'll notify you here when leaves are requested, approved, or
                  changed.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const config = getNotificationConfig(n.type);
                const IconComponent = config.icon;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.is_read) markReadMutation.mutate(n.id);
                      const route = getNotificationRoute(n, role);
                      navigate(route);
                      setOpen(false);
                    }}
                    className={`relative w-full text-left px-5 py-3.5 transition-colors hover:bg-surface flex gap-2.5 items-start ${
                      !n.is_read
                        ? "bg-[#F7F8FF]"
                        : ""
                    }`}
                  >
                    {/* Icon badge */}
                    <div
                      className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 mt-0.5 ${config.bg}`}
                    >
                      <IconComponent className="w-[14px] h-[14px]" />
                    </div>

                    {/* Content text */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-[12.5px] leading-snug break-words ${!n.is_read ? "font-semibold text-ink" : "font-medium text-ink-soft"}`}
                        >
                          {n.title}
                        </p>
                        {!n.is_read && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                        )}
                      </div>
                      <p className="text-[11.5px] text-muted mt-0.5 leading-normal break-words">
                        {n.message}
                      </p>

                      {/* Timestamp */}
                      <div className="flex items-center gap-[5px] text-[11px] text-muted mt-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {formatDistanceToNow(new Date(n.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
