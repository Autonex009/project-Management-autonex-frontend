import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import toast from "react-hot-toast";
import Modal from "../ui/Modal";
import { Glyph } from "../employee/dashParts";
import { FloorPicker, LunchPicker, MoodPicker, PlacePicker, ProjectPicker, Question } from "./CheckinParts";
import { checkinApi, subProjectApi, canteenMenuApi } from "../../services/api";
import useCheckinStore from "../../store/useCheckinStore";
import { todayLocalISO } from "../../utils/workforce";
import { useTodayCheckin } from "../../hooks/useTodayCheckin";

const OFFICE_FLOORS = ["7", "9", "15", "17"];

const CANTEEN_CLOSURE_START_IST = "2026-12-20";
// Reopening date is not fixed yet; set an end date when ready to reopen.
const CANTEEN_CLOSURE_END_IST = null;

const getIstDateAndHour = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    hour: parseInt(map.hour, 10) % 24,
  };
};

const isDateInCanteenClosure = (dateStr) =>
  dateStr >= CANTEEN_CLOSURE_START_IST &&
  (!CANTEEN_CLOSURE_END_IST || dateStr <= CANTEEN_CLOSURE_END_IST);

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

export default function DailyCheckInModal() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const todayStr = todayLocalISO();
  const [user, setUser] = useState(null);
  const [workMode, setWorkMode] = useState("WFO");
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [mood, setMood] = useState(null);
  // Home asks fewer questions, so the window keeps the height it had for the office.
  const questionsRef = useRef(null);
  const [officeHeight, setOfficeHeight] = useState(0);
  const [officeFloor, setOfficeFloor] = useState("");
  const [lunchPreference, setLunchPreference] = useState("");

  const [canteenClosureState, setCanteenClosureState] = useState(() => {
    const { dateStr, hour } = getIstDateAndHour();
    return {
      isWeeklyClosed: isDateInCanteenClosure(dateStr),
      isCutoffClosed: hour >= 11,
    };
  });
  const isCanteenClosed =
    canteenClosureState.isWeeklyClosed || canteenClosureState.isCutoffClosed;
  const [selectedCanteenItem, setSelectedCanteenItem] = useState(null);

  const { isDismissed, isOpenManually, dismiss, setModalOpen, setCanLoadDashboard } = useCheckinStore();

  useEffect(() => {
    try {
      const userStr = localStorage.getItem("user");
      const parsedUser = userStr ? JSON.parse(userStr) : null;
      setUser(parsedUser);
      if (!parsedUser?.employee_id || parsedUser?.must_change_password) {
        setCanLoadDashboard(true);
      }
    } catch {
      setUser(null);
      setCanLoadDashboard(true);
    }
  }, [location.pathname, setCanLoadDashboard]);

  const hasEmployeeRecord = Boolean(user?.employee_id) && !user?.must_change_password;

  const { data: status, isLoading, isError } = useTodayCheckin(hasEmployeeRecord);

  useEffect(() => {
    if (!status) return;
    setWorkMode(status.suggested_work_mode || "WFO");
    if (status.project_options?.length > 0) {
      setSelectedProjects(status.project_options.map((p) => p.project_id));
    }
    // Reset WFO-only fields
    setOfficeFloor("");
    setLunchPreference("");
  }, [status]);

  const isAuthRoute =
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/forgot-password') ||
    location.pathname.startsWith('/reset-password') ||
    location.pathname.startsWith('/employee-signup');

  const shouldPrompt = hasEmployeeRecord && !isLoading && status && !status.already_checked_in && !isAuthRoute;
  const isOpen = Boolean(shouldPrompt && (!isDismissed || isOpenManually));

  useEffect(() => {
    setModalOpen(isOpen);
    return () => setModalOpen(false);
  }, [isOpen, setModalOpen]);

  // Refresh closure and cutoff state whenever modal becomes visible
  useEffect(() => {
    if (isOpen) {
      const { dateStr, hour } = getIstDateAndHour();
      setCanteenClosureState({
        isWeeklyClosed: isDateInCanteenClosure(dateStr),
        isCutoffClosed: hour >= 11,
      });
    }
  }, [isOpen]);

  // Law 1: Fetch menu only when modal is open, WFO, and canteen booking is open
  const { data: canteenMenu = [], isLoading: isCanteenMenuLoading } = useQuery({
    queryKey: ["canteenMenu", todayStr],
    queryFn: ({ signal }) => canteenMenuApi.getMenu(signal),
    enabled: isOpen && workMode === "WFO" && !isCanteenClosed,
    staleTime: 0,
    refetchOnMount: "always",
  });

  // Auto-default to 'none' (No Lunch Plan) whenever canteen booking is closed (weekly closure or >= 11:00 AM IST)
  useEffect(() => {
    if (isCanteenClosed && workMode === "WFO") {
      if (lunchPreference !== "none") {
        setLunchPreference("none");
      }
      if (selectedCanteenItem !== null) {
        setSelectedCanteenItem(null);
      }
    }
  }, [isCanteenClosed, workMode, lunchPreference, selectedCanteenItem]);

  // Auto-select or re-validate item when menu loads and updates (before 11 AM)
  useEffect(() => {
    if (!isCanteenClosed && canteenMenu.length > 0) {
      const stillValid = canteenMenu.some((item) => item.id === selectedCanteenItem?.id);
      if (!selectedCanteenItem || !stillValid) {
        setSelectedCanteenItem(canteenMenu[0]);
      }
    }
  }, [canteenMenu, isCanteenClosed, selectedCanteenItem]);

  useEffect(() => {
    if (isError || (status && status.already_checked_in) || isDismissed) {
      setCanLoadDashboard(true);
    }
  }, [status, isError, isDismissed, setCanLoadDashboard]);

  // Safety fallback: if modal is not active and checkin settled, don't keep dashboard waiting indefinitely
  useEffect(() => {
    if (isOpen) return;
    const timer = setTimeout(() => {
      setCanLoadDashboard(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [isOpen, setCanLoadDashboard]);

  const toggleProject = (id) => {
    setSelectedProjects((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const inOffice = workMode === "WFO";
  const missing = [
    inOffice && !officeFloor && "a floor",
    !selectedProjects.length && "a project",
    !mood && "how you feel",
    inOffice && !lunchPreference && "lunch",
    inOffice && lunchPreference === "canteen" && !isCanteenClosed && !selectedCanteenItem && canteenMenu.length > 0 && "a meal",
  ].filter(Boolean);
  const ready = missing.length === 0;

  const chooseWorkMode = (mode) => {
    if (mode === workMode) return;
    setOfficeHeight(mode === "WFH" ? questionsRef.current?.offsetHeight || 0 : 0);
    setWorkMode(mode);
    setOfficeFloor("");
    setLunchPreference(mode === "WFO" && isCanteenClosed ? "none" : "");
    setSelectedCanteenItem(null);
  };

  const chooseLunch = (choice) => {
    setLunchPreference(choice);
    if (choice === "none") setSelectedCanteenItem(null);
  };

  const { mutate: submit, isPending } = useMutation({
    mutationFn: () =>
      checkinApi.submit({
        work_mode: workMode,
        project_ids: selectedProjects,
        mood,
        office_floor: workMode === "WFO" ? officeFloor : null,
        lunch_preference: workMode === "WFO" ? lunchPreference : null,
        tiffin_type: (workMode === "WFO" && lunchPreference === "canteen")
          ? selectedCanteenItem?.name || "Standard Canteen Meal"
          : null,
      }),
    onSuccess: () => {
      toast.success("✓ Checked in — have a great day!", {
        id: "checkin-toast",
        duration: 3000,
        icon: "👋",
      });
      queryClient.invalidateQueries({ queryKey: ["checkin-today"] });
      queryClient.invalidateQueries({ queryKey: ["checkin-pulse"] });
      queryClient.invalidateQueries({ queryKey: ["checkins-admin-today"] });
      queryClient.invalidateQueries({ queryKey: ["checkins-team-today"] });
      dismiss();
    },
    onError: (err) => {
      const detail = err?.response?.data?.detail;
      // Clear alert for office Wi-Fi restriction block
      if (typeof detail === "string" && detail.includes("Office Wi-Fi")) {
        toast.error(detail, { id: "checkin-toast", duration: 6000, icon: "📶" });
        return;
      }
      // Graceful recovery for the 10:59 AM in-flight submission race condition
      if (typeof detail === "string" && detail.includes("11:00 AM IST")) {
        setCanteenClosureState((prev) => ({ ...prev, isCutoffClosed: true }));
        setLunchPreference("none");
        setSelectedCanteenItem(null);
        toast.error("11:00 AM cutoff reached. 'No Lunch Plan' has been selected for your check-in. Please submit again.", {
          id: "checkin-toast",
        });
        return;
      }
      const msg =
        err?.response?.data?.detail?.[0]?.msg ||
        detail ||
        "Couldn't submit your check-in. Please try again.";
      toast.error(typeof msg === "string" ? msg : "Couldn't submit your check-in.", {
        id: "checkin-toast",
      });
    },
  });

  const handleSubmit = () => {
    if (ready && !isPending) submit();
  };

  const projectOptions = useMemo(
    () => (Array.isArray(status?.project_options) ? status.project_options : []),
    [status]
  );

  const { data: allProjects } = useQuery({
    queryKey: ["all-sub-projects-dropdown"],
    queryFn: () => subProjectApi.getDropdown(),
    enabled: isOpen,
    staleTime: 60000,
  });

  const fallbackOptions = useMemo(() => {
    const assignedIds = new Set(projectOptions.map((p) => p.project_id));
    const list = Array.isArray(allProjects) ? allProjects : [];
    const opts = list
      .filter((p) => !assignedIds.has(p.id) && p.project_status !== "archived")
      .map((p) => ({ label: p.name, value: p.id }));
    opts.push({ label: "Other", value: "other" });
    return opts;
  }, [allProjects, projectOptions]);

  if (!isOpen) return null;

  const closedText = canteenClosureState.isWeeklyClosed
    ? "No reopening date yet. We will tell everyone."
    : "Booking closes at 11:00 AM each day.";

  return (
    <Modal isOpen={isOpen} onClose={dismiss} className="!max-w-[848px] !rounded-[19.2px]" maxHeight="94vh" disableBackdropClose={!isOpenManually}>
      <header className="flex shrink-0 items-center gap-[12.8px] border-b border-line px-4 py-[13px] sm:px-[22.4px]">
        <span className="grid h-[41.6px] w-[41.6px] shrink-0 place-items-center rounded-[9px] bg-brand text-white">
          <Glyph name="calCheck" size={20.8} />
        </span>
        <div className="min-w-0 flex-1 leading-[1.35]">
          <h2 className="truncate text-[20px] font-bold tracking-[-.035em] text-ink">
            {greeting()}, {user?.name?.split(" ")[0] || "there"}
          </h2>
          <p className="text-[12.8px] text-muted">{format(new Date(), "EEEE, d MMMM")}</p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={dismiss}
          className="grid h-[36.8px] w-[36.8px] shrink-0 place-items-center rounded-control border border-line bg-white text-ink transition-colors hover:bg-surface-head"
        >
          <Glyph name="x" size={15.2} />
        </button>
      </header>

      <div
        ref={questionsRef}
        className="grid min-h-0 flex-1 overflow-y-auto md:min-h-[min(480px,70vh)] md:grid-cols-2"
        style={officeHeight ? { minHeight: `min(${officeHeight}px, 78vh)` } : undefined}
      >
        <div className="flex min-w-0 flex-col gap-[19.2px] px-4 py-[19.2px] sm:px-[22.4px]">
          <Question icon="pin" tone="brand" title="Where are you working today?" required>
            <PlacePicker value={workMode} onChange={chooseWorkMode} />
          </Question>
          {inOffice && (
            <Question icon="build" tone="blue" title="Which floor?" required>
              <FloorPicker floors={OFFICE_FLOORS} value={officeFloor} onChange={setOfficeFloor} />
            </Question>
          )}
          <Question icon="smile" tone="violet" title="How are you feeling?" required>
            <MoodPicker value={mood} onChange={setMood} />
          </Question>
        </div>

        <div className="flex min-w-0 flex-col gap-[19.2px] border-t border-line px-4 py-[19.2px] sm:px-[22.4px] md:border-l md:border-t-0">
          <Question icon="folder" tone="green" title="What are you working on?" required>
            <ProjectPicker allocated={projectOptions} others={fallbackOptions} selected={selectedProjects} onToggle={toggleProject} />
          </Question>
          {inOffice ? (
            <Question icon="lunch" tone="amber" title="Lunch" required={!isCanteenClosed}>
              <LunchPicker
                value={lunchPreference}
                onChange={chooseLunch}
                closed={isCanteenClosed ? closedText : null}
                menu={canteenMenu}
                loading={isCanteenMenuLoading}
                meal={selectedCanteenItem}
                onMeal={setSelectedCanteenItem}
              />
            </Question>
          ) : (
            <p className="flex items-center gap-3 rounded-control bg-[#F1EBFE] px-[14.4px] py-[13.6px] text-[12.8px] leading-normal text-[#3D2487]">
              <Glyph name="home" size={19.2} />
              No floor or lunch needed today.
              {status?.suggested_work_mode === "WFH" && " Your work from home day is already approved."}
            </p>
          )}
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center gap-[9.6px] border-t border-line bg-[#F7F8FB] px-4 py-[11px] sm:px-[22.4px]">
        <p role="status" className={`flex basis-full items-center sm:flex-[1_1_192px] gap-2 text-[12.8px] font-semibold ${ready ? "text-[#08664F]" : "text-[#6B4100]"}`}>
          <Glyph name={ready ? "checkCircle" : "alert"} size={16} />
          {ready ? "All set for today" : `Still to choose: ${missing.join(", ")}`}
        </p>
        <button
          type="button"
          onClick={dismiss}
          disabled={isPending}
          className="h-[41.6px] flex-1 rounded-control border border-line bg-white px-[17.6px] sm:flex-none text-[13.6px] font-semibold text-ink transition-colors hover:bg-surface-head disabled:opacity-60"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!ready || isPending}
          className="flex h-[41.6px] flex-1 items-center justify-center gap-2 rounded-control bg-[#0B7D62] sm:flex-none px-6 text-[13.6px] font-bold text-white transition-colors hover:bg-[#096A53] disabled:cursor-not-allowed disabled:bg-[#D9DDE8] disabled:text-muted"
        >
          <Glyph name="check" size={15.2} className="[stroke-width:2.6]" />
          {isPending ? "Checking in..." : "Check in"}
        </button>
      </footer>
    </Modal>
  );
}
