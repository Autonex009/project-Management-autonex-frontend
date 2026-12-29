/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { ArrowRight, Heart, Search } from "lucide-react";
import Modal from "../ui/Modal";
import IconTile from "../ui/IconTile";
import ChartCard, { ChartEmpty, ChartNote } from "./ChartCard";

const LABEL = { GOOD: "Good", AVG: "Average", POOR: "Poor", UNSPECIFIED: "Not rated" };
const COLOR = { GOOD: "#0B7D62", AVG: "#F2A51F", POOR: "#D12F49", UNSPECIFIED: "#B8BED2" };
const TEXT = { GOOD: "text-[#08664F]", AVG: "text-[#7A4600]", POOR: "text-[#B01732]", UNSPECIFIED: "text-muted" };
const TILE = {
  GOOD: "border-emerald-200 bg-emerald-50",
  AVG: "border-amber-200 bg-amber-50",
  POOR: "border-rose-200 bg-rose-50",
};

/** Half ring. Segments: [{ key, percent }], drawn left to right. */
const SentimentArc = ({ segments, label, value, caption, captionClass }) => {
  let start = 0;
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="relative h-[86px] w-[157px]">
        <svg viewBox="0 0 196 108" fill="none" strokeWidth="20" role="img" aria-label={label} className="h-full w-full">
          <path d="M12 98A86 86 0 0 1 184 98" stroke="#E0E4EF" />
          {segments
            .filter((s) => s.percent > 0)
            .map((s, i, shown) => {
              const from = start;
              start += s.percent;
              const gap = i < shown.length - 1 ? 1.4 : 0;
              return (
                <g key={s.key}>
                  {gap > 0 && (
                    <path d="M12 98A86 86 0 0 1 184 98" pathLength="100" stroke="#fff" strokeDasharray={`${s.percent} 200`} strokeDashoffset={-from} />
                  )}
                  <path
                    d="M12 98A86 86 0 0 1 184 98"
                    pathLength="100"
                    stroke={s.color || COLOR[s.key]}
                    strokeDasharray={`${Math.max(0.5, s.percent - gap)} 200`}
                    strokeDashoffset={-from}
                  />
                </g>
              );
            })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center leading-[1.15]">
          <strong className="block text-[25.5px] font-bold">{value}</strong>
          <span className={`font-semibold ${captionClass}`}>{caption}</span>
        </div>
      </div>
    </div>
  );
};

/** Client sentiment: the spread across all projects, or one project's rating. */
const ProjectDeliveryPacingCard = ({
  isGlobal = true,
  projects = [],
  projectAnalytics = null,
  selectedProject = null,
  onSelectProject = null,
}) => {
  const [activeCategoryModal, setActiveCategoryModal] = useState(null); // 'GOOD' | 'AVG' | 'POOR' | null
  const [modalSearch, setModalSearch] = useState("");

  // Categorize projects into sentiment groups
  const sentimentGroups = useMemo(() => {
    if (!projects || projects.length === 0) {
      return { GOOD: [], AVG: [], POOR: [] };
    }

    const goodList = [];
    const avgList = [];
    const poorList = [];

    projects.forEach((p) => {
      const raw = String(p.sentiment || "").toUpperCase().trim();
      if (raw === "POOR" || raw.includes("RISK") || raw.includes("CRITICAL")) {
        poorList.push(p);
      } else if (raw === "AVG" || raw.includes("CAUTION") || raw.includes("ATTENTION")) {
        avgList.push(p);
      } else {
        goodList.push(p);
      }
    });

    return {
      GOOD: goodList,
      AVG: avgList,
      POOR: poorList,
    };
  }, [projects]);

  // Global Scope Calculations
  const globalHealth = useMemo(() => {
    if (!isGlobal || !projects || projects.length === 0) return null;

    const healthy = sentimentGroups.GOOD.length;
    const caution = sentimentGroups.AVG.length;
    const critical = sentimentGroups.POOR.length;

    const total = projects.length;
    return {
      total,
      healthy,
      caution,
      critical,
    };
  }, [isGlobal, projects, sentimentGroups]);

  // Project Scope Calculations
  const projectSentimentData = useMemo(() => {
    if (isGlobal) return null;

    const rawSentiment = String(
      selectedProject?.sentiment || projectAnalytics?.sentiment || ""
    ).toUpperCase().trim();

    let key = "UNSPECIFIED";
    if (rawSentiment === "GOOD" || rawSentiment.includes("POSITIVE") || rawSentiment.includes("HEALTHY")) {
      key = "GOOD";
    } else if (rawSentiment === "AVG" || rawSentiment.includes("CAUTION") || rawSentiment.includes("AVERAGE")) {
      key = "AVG";
    } else if (rawSentiment === "POOR" || rawSentiment.includes("RISK") || rawSentiment.includes("CRITICAL")) {
      key = "POOR";
    }

    const notes = selectedProject?.sentiment_notes || projectAnalytics?.sentiment_notes || selectedProject?.notes || "";

    return {
      key,
      notes,
    };
  }, [isGlobal, selectedProject, projectAnalytics]);

  // Filtered projects list for active modal
  const modalProjectsList = useMemo(() => {
    if (!activeCategoryModal) return [];
    const list = sentimentGroups[activeCategoryModal] || [];
    if (!modalSearch) return list;
    const q = modalSearch.toLowerCase();
    return list.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.project_name || "").toLowerCase().includes(q) ||
        (p.project_id || "").toString().toLowerCase().includes(q)
    );
  }, [activeCategoryModal, sentimentGroups, modalSearch]);

  const handleProjectClick = (projectId) => {
    if (onSelectProject && projectId) {
      onSelectProject(projectId);
      setActiveCategoryModal(null);
    }
  };

  if (isGlobal) {
    if (!globalHealth) {
      return (
        <ChartCard icon={Heart} title="Client sentiment">
          <ChartEmpty>No client sentiment yet</ChartEmpty>
        </ChartCard>
      );
    }

    const { total, healthy, caution, critical } = globalHealth;
    const goodPercent = Math.round((healthy / total) * 100);

    return (
      <>
        <ChartCard icon={Heart} title="Client sentiment">
          <SentimentArc
            label={`${goodPercent} percent good`}
            value={`${goodPercent}%`}
            caption="Good"
            captionClass={TEXT.GOOD}
            segments={[
              { key: "GOOD", percent: (healthy / total) * 100 },
              { key: "AVG", percent: (caution / total) * 100 },
              { key: "POOR", percent: (critical / total) * 100 },
            ]}
          />
          <div className="grid grid-cols-3 gap-1.5">
            {[
              ["GOOD", healthy],
              ["AVG", caution],
              ["POOR", critical],
            ].map(([key, count]) => (
              <button
                key={key}
                type="button"
                title={`See projects rated ${LABEL[key].toLowerCase()}`}
                onClick={() => {
                  setModalSearch("");
                  setActiveCategoryModal(key);
                }}
                className={`flex min-w-0 cursor-pointer flex-col rounded-[9px] border px-2 py-[7px] text-left 2xl:px-2.5 leading-[1.35] transition-colors hover:border-brand ${
                  count > 0 ? TILE[key] : "border-line bg-surface"
                }`}
              >
                <strong className={`text-[17px] font-bold ${count > 0 ? TEXT[key] : "text-muted"}`}>{count}</strong>
                <span className="truncate">{LABEL[key]}</span>
              </button>
            ))}
          </div>
          <ChartNote>
            <strong>{total}</strong> signals, {critical > 0 ? `${critical} rated poor` : "none rated poor"}
          </ChartNote>
        </ChartCard>

        {/* SENTIMENT PROJECTS LIST MODAL */}
        {activeCategoryModal && (
          <Modal
            isOpen={Boolean(activeCategoryModal)}
            onClose={() => setActiveCategoryModal(null)}
            size="lg"
          >
            <Modal.Header onClose={() => setActiveCategoryModal(null)}>
              <div className="flex items-center gap-2">
                <IconTile icon={Heart} />
                <div>
                  <h3 className="text-[14.5px] font-semibold text-ink">
                    {LABEL[activeCategoryModal]} sentiment
                  </h3>
                  <p className="text-[12px] text-muted">
                    Showing {modalProjectsList.length} of {sentimentGroups[activeCategoryModal]?.length || 0} projects
                  </p>
                </div>
              </div>
            </Modal.Header>

            <Modal.Body className="space-y-3">
              {/* Modal Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  className="input !pl-9"
                />
              </div>

              {/* Projects List */}
              <div className="divide-y divide-line-faint max-h-[360px] overflow-y-auto pr-1">
                {modalProjectsList.length === 0 ? (
                  <div className="py-8 text-center text-[12px] text-muted">
                    No matching projects found.
                  </div>
                ) : (
                  modalProjectsList.map((p) => {
                    const hours = p.autonex_platform_hours || p.hours || 0;
                    return (
                      <div
                        key={p.project_id || p.id || p.name}
                        onClick={() => handleProjectClick(p.project_id || p.id)}
                        className="group flex cursor-pointer items-center justify-between rounded-[8px] px-3 py-2.5 transition-colors hover:bg-surface"
                      >
                        <div className="min-w-0 flex-1 pr-3">
                          <div className="truncate text-[12.5px] font-semibold text-ink transition-colors group-hover:text-brand-dark">
                            {p.name || p.project_name || "Unnamed Project"}
                          </div>
                          {p.pm_name && (
                            <div className="text-[11px] text-muted">
                              PM: {p.pm_name}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-[12.5px] font-bold text-ink">
                              {hours}h
                            </div>
                            <div className="text-[11px] text-muted">logged</div>
                          </div>

                          <div className="grid h-6 w-6 place-items-center rounded-[7px] bg-brand-soft text-brand-dark transition-colors group-hover:bg-brand group-hover:text-white">
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Modal.Body>
          </Modal>
        )}
      </>
    );
  }

  const { key, notes } = projectSentimentData;
  // The three ratings run left to right; only the project's own one is coloured in.
  const zones = ["POOR", "AVG", "GOOD"].map((zone) => ({
    key: zone,
    percent: 100 / 3,
    color: zone === key ? COLOR[zone] : "#E0E4EF",
  }));

  return (
    <ChartCard icon={Heart} title="Client sentiment">
      <div className="flex flex-1 flex-col justify-center">
        <div className="flex h-[86px]">
          <SentimentArc label={`Client sentiment: ${LABEL[key]}`} value="" caption="" captionClass="" segments={zones} />
        </div>
      <div className="-mt-[32px] text-center leading-[1.15]">
        <strong className={`block text-[21px] font-bold ${TEXT[key]}`}>{LABEL[key]}</strong>
        <span className="text-muted">client rating</span>
      </div>
      </div>
      <ChartNote>{notes || (key === "UNSPECIFIED" ? "No rating recorded for this project" : `Rated ${LABEL[key].toLowerCase()} by the client`)}</ChartNote>
    </ChartCard>
  );
};

export default ProjectDeliveryPacingCard;
