/* eslint-disable react/prop-types */
import React, { useState, useMemo } from "react";
import { FolderKanban, Search, ArrowUpRight } from "lucide-react";
import Table from "../ui/Table";
import Badge from "../ui/Badge";
import DynamicTooltip from "../ui/DynamicTooltip";
import IconTile from "../ui/IconTile";
import { formatDisplayName } from "../../utils/displayName";

const fmtHours = (h) =>
  h != null && !isNaN(h)
    ? `${Number(h).toLocaleString("en-US", { minimumFractionDigits: Number(h) % 1 !== 0 ? 1 : 0, maximumFractionDigits: 1 })}h`
    : "0h";

const SentimentBadge = ({ sentiment }) => {
  const norm = String(sentiment || "").trim().toUpperCase();
  const [tone, label] =
    norm === "POOR" ? ["red", "Poor"] : norm === "AVG" || norm === "AVERAGE" ? ["amber", "Avg"] : ["green", "Good"];
  return (
    <Badge tone={tone} className="!px-2.5 !py-[2px] !text-[10.5px]">
      {label}
    </Badge>
  );
};

const extractNames = (row, ...keys) => {
  const project = row?.project || row || {};
  for (const k of keys) {
    const val = row?.[k] ?? project?.[k];
    if (val != null) {
      if (Array.isArray(val)) {
        const names = val
          .map((item) => (typeof item === "object" ? item?.name : item))
          .filter(Boolean);
        if (names.length > 0) return names;
      } else if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed && trimmed !== "-" && trimmed !== "—") {
          return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
        }
      }
    }
  }
  return [];
};

const formatLeaders = (namesList) => {
  const list = Array.isArray(namesList) ? namesList : [namesList];
  const valid = list
    .map((n) => (typeof n === "string" ? n.trim() : ""))
    .filter((n) => n && n !== "-" && n !== "—");

  if (valid.length === 0) {
    return { display: "—", full: "—", isEmpty: true };
  }
  const full = valid.join(", ");
  const display = valid.map((n) => formatDisplayName(n) || n).join(", ");
  return { display, full, isEmpty: false };
};

const renderLeaderCell = (row, ...keys) => {
  const raw = extractNames(row, ...keys);
  const { display, full, isEmpty } = formatLeaders(raw);

  if (isEmpty) return "—";
  return <DynamicTooltip text={display} tooltip={full} placement="bottom" className="text-[11.5px]" />;
};

// Default fallback list exactly matching image copy 25.png and image.png
const DEFAULT_PROJECTS = [
  { id: 1, name: "W-Production Project", client: "Walden", autonexHours: 1976.9, annotators: 71, reviewers: 9, sentiment: "AVG", pm_names: ["Rahul Kumar", "Manish Thombre"], team_lead_names: ["Rajani Chouhan", "Prathamesh Sawle"] },
  { id: 2, name: "Walden_BOS", client: "Walden", autonexHours: 1227.7, annotators: 24, reviewers: 6, sentiment: "GOOD", pm_names: ["Chirag Rao"], team_lead_names: ["Badiuz Faruqui", "Anubhav Omkar"] },
  { id: 3, name: "Gen2_import_v1", client: "Truck-Boxes", autonexHours: 73.1, annotators: 0, reviewers: 4, sentiment: "GOOD", pm_names: ["Sukrut Nivendkar"], team_lead_names: [] },
  { id: 4, name: "Maps - QA_Prod", client: "Boston Dynamics", autonexHours: 0, annotators: 3, reviewers: 10, sentiment: "GOOD", pm_names: ["Piyush Dharpure"], team_lead_names: ["Anjali Dongre"] },
  { id: 5, name: "Small Model Evaluation 2", client: "TML", autonexHours: 0, annotators: 0, reviewers: 0, sentiment: "GOOD", pm_names: ["Eknath Niraj Agrawal"], team_lead_names: [] },
  { id: 6, name: "Ground Vehicles", client: "Maxar/Vantor", autonexHours: 0, annotators: 0, reviewers: 6, sentiment: "GOOD", pm_names: ["Sukrut Nivendkar"], team_lead_names: [] },
  { id: 7, name: "Pedestrian Safety v3", client: "Aptiv", autonexHours: 0, annotators: 12, reviewers: 2, sentiment: "GOOD", pm_names: ["Chirag Rao"], team_lead_names: [] },
  { id: 8, name: "Lane Detection Core", client: "Waymo", autonexHours: 0, annotators: 8, reviewers: 3, sentiment: "GOOD", pm_names: ["Chirag Rao"], team_lead_names: [] },
];

export default function ProjectsSummaryCard({
  projects = [],
  totalProjects = 121,
  pageSize = 8,
  currentPage = 1,
  onPageChange,
  serverSide = false,
  totalItems,
  onOpenProject,
  onViewAllProjects,
  isLoading = false,
  className = "",
}) {
  const [searchTerm, setSearchTerm] = useState("");

  const projectList = projects.length > 0 ? projects : DEFAULT_PROJECTS;

  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) return projectList;
    const q = searchTerm.toLowerCase();
    return projectList.filter((p) => {
      const name = p.name || p.project?.name || "";
      const client = p.client || p.project?.client || "";
      const pms = extractNames(p, "pm_names", "project_manager", "program_managers", "pm").join(" ");
      const tls = extractNames(p, "team_lead_names", "team_leads", "team_lead", "tl").join(" ");
      return (
        name.toLowerCase().includes(q) ||
        client.toLowerCase().includes(q) ||
        pms.toLowerCase().includes(q) ||
        tls.toLowerCase().includes(q)
      );
    });
  }, [projectList, searchTerm]);

  const maxHours = useMemo(() => {
    const hoursArr = projectList.map((p) => Number(p.autonexHours ?? p.hours ?? 0));
    const maxVal = Math.max(...hoursArr, 0);
    return maxVal > 0 ? maxVal * 1.8 : 3500;
  }, [projectList]);

  const columns = useMemo(
    () => [
      {
        key: "project",
        label: "PROJECT",
        align: "left",
        width: "w-[24%]",
        render: (_, row) => {
          const project = row.project || row;
          return (
            <div className="min-w-0 leading-[1.3]">
              <div className="truncate text-[12px] font-semibold text-ink transition-colors group-hover:text-brand-dark">
                {project.name}
              </div>
              <div className="truncate text-[10.5px] text-muted">
                {project.client || "Internal"}
              </div>
            </div>
          );
        },
      },
      {
        key: "pm",
        label: "PROJECT MANAGER",
        align: "left",
        width: "w-[18%]",
        render: (_, row) =>
          renderLeaderCell(row, "pm_names", "project_manager", "program_managers", "pm"),
      },
      {
        key: "tl",
        label: "TEAM LEAD",
        align: "left",
        width: "w-[18%]",
        render: (_, row) =>
          renderLeaderCell(row, "team_lead_names", "team_leads", "team_lead", "tl"),
      },
      {
        key: "hours",
        label: "HOURS",
        align: "left",
        width: "w-[18%]",
        render: (_, row) => {
          const hours = Number(row.autonexHours ?? row.hours ?? 0);
          const percent = hours > 0 ? Math.min(100, Math.max(5, (hours / maxHours) * 100)) : 2;
          return (
            <div className="flex w-full flex-col gap-[3px]">
              <div className="font-mono text-[10.5px] font-semibold text-brand-dark">
                {fmtHours(hours)}
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#E0E4EF]">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        key: "ar",
        label: "A / R",
        align: "center",
        width: "w-[10%]",
        render: (_, row) => {
          const project = row.project || row;
          const annotators = row.annotators ?? project.autonex_annotators ?? 0;
          const reviewers = row.reviewers ?? project.autonex_reviewers ?? 0;
          return (
            <span className="font-mono text-[10.5px]">
              {annotators} / {reviewers}
            </span>
          );
        },
      },
      {
        key: "sentiment",
        label: "SENTIMENT",
        align: "right",
        width: "w-[12%]",
        render: (_, row) => {
          const project = row.project || row;
          const sentiment = row.sentiment || project.sentiment || "GOOD";
          return (
            <div className="flex justify-end">
              <SentimentBadge sentiment={sentiment} />
            </div>
          );
        },
      },
    ],
    [maxHours]
  );

  const effectiveTotal = totalItems ?? totalProjects ?? 123;

  const headerTitle = (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <IconTile icon={FolderKanban} />
      <h2 className="text-[13.5px] font-semibold text-ink">Projects</h2>
      <span className="font-mono text-[10.5px] text-muted">
        {effectiveTotal} total · top {pageSize} by hours
      </span>
    </div>
  );

  const headerAction = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex h-[29px] w-[176px] items-center gap-[7px] rounded-control-sm border border-[#CDD1E6] bg-white px-2.5 text-muted focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand/20">
        <Search className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search projects"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search..."
          className="min-w-0 flex-1 bg-transparent text-[11.5px] text-ink outline-none focus-visible:outline-none"
        />
      </label>
      <button
        type="button"
        onClick={onViewAllProjects}
        className="flex h-[29px] cursor-pointer items-center gap-[5px] rounded-control-sm border border-line bg-white px-[11px] text-[11.5px] font-semibold text-brand-dark transition-colors hover:bg-surface-head"
      >
        View all
        <ArrowUpRight className="h-[11px] w-[11px]" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <Table
      variant="dashboard"
      className={`animate-rise !rounded-[14px] ${className}`}
      minWidth={690}
      title={headerTitle}
      headerAction={headerAction}
      columns={columns}
      data={filteredProjects}
      loading={isLoading}
      serverSide={serverSide}
      totalItems={effectiveTotal}
      currentPage={currentPage}
      pageSize={pageSize}
      onPageChange={onPageChange}
      onRowClick={onOpenProject}
      emptyState={{
        title: "No projects",
        description: "No active projects match your search query",
      }}
    />
  );
}
