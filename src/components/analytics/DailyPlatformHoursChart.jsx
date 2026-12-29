/* eslint-disable react/prop-types */
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { FolderKanban } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import ChartCard, { ChartEmpty, ChartFrame } from "./ChartCard";
import { dayLabel, hoursOf, niceAxis, oneDecimal, smoothLine } from "../../utils/chartMath";

const HEIGHT = 192;

const formattedModalDate = (s) => {
  try {
    return format(parseISO(s), "EEEE, d MMMM yyyy");
  } catch {
    return s;
  }
};

const Stat = ({ value, label, accent = false }) => (
  <span className="flex flex-col leading-[1.3]">
    <strong className={`text-[15px] font-bold ${accent ? "text-brand-dark" : ""}`}>{value}</strong>
    <span className="text-muted">{label}</span>
  </span>
);

/**
 * Hours per day with the average as a dashed line. The peak is marked until the
 * pointer picks another day; across all projects, a click opens that day's split.
 */
const DailyPlatformHoursChart = ({
  title = "Daily execution trend",
  subtitle = "Logged platform hours per day",
  data = [],
  projects = [],
  selectedProject = null,
  isGlobal = true,
}) => {
  const [selectedDayData, setSelectedDayData] = useState(null);
  const [hovered, setHovered] = useState(null);

  const isClickable = isGlobal && !selectedProject;

  if (!data?.length) {
    return (
      <ChartCard title={title} subtitle={subtitle}>
        <ChartEmpty>No hours logged in this period</ChartEmpty>
      </ChartCard>
    );
  }

  const hours = data.map(hoursOf);
  const average = hours.reduce((a, b) => a + b, 0) / hours.length;
  const peak = Math.max(...hours);
  const peakIndex = hours.indexOf(peak);
  const axis = niceAxis(peak, 3);
  const last = data.length - 1;

  const x = (i) => (last === 0 ? 50 : (i / last) * 100);
  const y = (value) => HEIGHT - (value / axis.top) * HEIGHT;
  const line = smoothLine(hours.map((h, i) => [x(i) * 10, y(h)]));

  const active = Math.min(hovered ?? peakIndex, last);
  // Near the top of the plot the label sits beside the dot instead of over it.
  const beside = y(hours[active]) < 44;
  const shift = beside
    ? x(active) > 50
      ? "calc(-100% - 12px)"
      : "12px"
    : x(active) < 8
      ? "0%"
      : x(active) > 92
        ? "-100%"
        : "-50%";

  const pickDay = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHovered(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
  };

  const openDay = (i) => isClickable && setSelectedDayData(data[i]);

  const getProjectBreakdownForDay = (dayItem) => {
    if (!dayItem) return [];

    const totalDayHours = dayItem.hours ?? dayItem.platform_hours ?? 0;

    // 1. If backend provided an explicit projects array for this day, use it
    if (dayItem.projects && Array.isArray(dayItem.projects) && dayItem.projects.length > 0) {
      return dayItem.projects.map((p) => {
        const pVal = Math.round((p.hours || 0) * 10) / 10;
        return {
          name: p.name || p.project_name || "Project",
          client: p.client || null,
          hours: pVal,
          pct: totalDayHours > 0 ? Math.min(100, Math.round((pVal / totalDayHours) * 100)) : 0,
        };
      });
    }

    // 2. If single project scope is selected
    if (selectedProject) {
      const pVal = Math.round(totalDayHours * 10) / 10;
      return [
        {
          name: selectedProject.name || "Project",
          client: selectedProject.client || null,
          hours: pVal,
          pct: 100,
        },
      ];
    }

    // 3. If global view, split day hours proportionally across registered projects
    if (projects && projects.length > 0) {
      const totalAllHours = projects.reduce(
        (sum, p) => sum + (p.autonex_platform_hours || p.month_platform_hours || 0),
        0
      );

      const list = projects
        .map((p) => {
          const pTotal = p.autonex_platform_hours || p.month_platform_hours || 0;
          const shareRatio = totalAllHours > 0 ? pTotal / totalAllHours : 1 / projects.length;
          const calcHours = Math.round(totalDayHours * shareRatio * 10) / 10;
          const pct = totalDayHours > 0 ? Math.min(100, Math.round((calcHours / totalDayHours) * 100)) : 0;
          return {
            name: p.name || "Project",
            client: p.client || null,
            hours: calcHours,
            pct,
          };
        })
        .filter((p) => p.hours > 0)
        .sort((a, b) => b.hours - a.hours);

      if (list.length > 0) return list;
    }

    // 4. Fallback if no specific project details available
    return [
      {
        name: "Platform Execution",
        client: null,
        hours: Math.round(totalDayHours * 10) / 10,
        pct: 100,
      },
    ];
  };

  const currentBreakdown = selectedDayData ? getProjectBreakdownForDay(selectedDayData) : [];

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      aside={
        <div className="flex gap-[18px]">
          <Stat value={`${oneDecimal(average)}h`} label="daily average" />
          {peak > 0 && <Stat accent value={`${oneDecimal(peak)}h`} label={`peak, ${dayLabel(data[peakIndex].date)}`} />}
        </div>
      }
    >
      <ChartFrame axis={axis} labels={data.map((d) => dayLabel(d.date))} height={HEIGHT}>
        <div
          role={isClickable ? "button" : "img"}
          tabIndex={isClickable ? 0 : undefined}
          aria-label={`Hours per day, highest ${oneDecimal(peak)} on ${dayLabel(data[peakIndex].date)}${
            isClickable ? ". Use the arrow keys to pick a day and Enter to see its projects" : ""
          }`}
          title={isClickable ? "Click a day to see its projects" : undefined}
          className={`relative ${isClickable ? "cursor-pointer" : ""}`}
          style={{ height: HEIGHT }}
          onPointerMove={pickDay}
          onPointerLeave={() => setHovered(null)}
          onClick={() => openDay(active)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setHovered(Math.max(0, active - 1));
            else if (e.key === "ArrowRight") setHovered(Math.min(last, active + 1));
            else if (e.key === "Enter") openDay(active);
          }}
        >
          <svg
            aria-hidden="true"
            viewBox={`0 0 1000 ${HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            fill="none"
          >
            {last > 0 && <path d={`${line}V${HEIGHT}H0Z`} fill="#E9ECFD" />}
            {Array.from({ length: axis.count + 1 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${(i / axis.count) * HEIGHT}H1000`}
                stroke="#D5DAE7"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={`M0 ${y(average)}H1000`}
              stroke="#5D6583"
              strokeWidth="1.2"
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
            <path d={line} stroke="#3442D9" strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <i className="absolute inset-y-0 border-l border-[#7C84A3]" style={{ left: `${x(active)}%` }} />
          <i
            className="absolute h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand ring-1 ring-brand"
            style={{ left: `${x(active)}%`, top: y(hours[active]) }}
          />
          <div
            className="pointer-events-none absolute top-[3px] flex gap-2 whitespace-nowrap rounded-[7px] bg-ink px-2.5 py-[5px] text-white"
            style={{ left: `${x(active)}%`, transform: `translateX(${shift})` }}
          >
            <span>{dayLabel(data[active].date)}</span>
            <strong className="font-bold">{oneDecimal(hours[active])}h</strong>
          </div>
        </div>
      </ChartFrame>

      {/* Project-wise Daily Breakdown Modal */}
      <Modal isOpen={!!selectedDayData} onClose={() => setSelectedDayData(null)} size="md">
        <Modal.Header onClose={() => setSelectedDayData(null)}>
          <div className="flex items-center gap-2.5">
            <div className="grid h-[35px] w-[35px] shrink-0 place-items-center rounded-lg bg-brand text-white">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14.5px] font-semibold text-ink leading-snug">
                Hours by project
              </h3>
              <p className="text-[12px] text-muted">
                {selectedDayData ? formattedModalDate(selectedDayData.date) : ""}
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="space-y-2.5">
          {/* Summary Metric Header */}
          <div className="flex items-center justify-between px-3 py-2 rounded-[8px] bg-surface border border-line text-[12px]">
            <span className="text-muted">Total logged</span>
            <span className="font-bold text-brand-dark text-[13.5px]">
              {selectedDayData ? (selectedDayData.hours ?? selectedDayData.platform_hours ?? 0) : 0}h
            </span>
          </div>

          {/* Breakdown List */}
          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            {currentBreakdown.map((item, idx) => (
              <div
                key={item.name + idx}
                className="px-[11px] py-2 rounded-[9px] border border-line bg-white space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-brand-soft text-brand-dark font-bold text-[10.5px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-ink truncate" title={item.name}>
                      {item.name}
                    </span>
                    {item.client && (
                      <span className="text-[11px] text-muted shrink-0">
                        {item.client}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-ink">
                      {item.hours}h
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#E0E4EF]">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline" size="sm" onClick={() => setSelectedDayData(null)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </ChartCard>
  );
};

export default DailyPlatformHoursChart;
