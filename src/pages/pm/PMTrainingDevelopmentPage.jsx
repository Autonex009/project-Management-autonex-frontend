import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Eye, Users2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import MyAssessmentsPanel from "../../components/training/MyAssessmentsPanel";
import ResultsAnalyticsTab from "../../components/training/ResultsAnalyticsTab";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import { assessmentApi } from "../../services/api";

/**
 * Training and Development for project managers and team leads.
 *  - Team progress: scores, alerts and recordings of the people on their own
 *    projects. The server picks the people, and nothing can be changed here.
 *  - My assessments: the tests assigned to them, as employees see them.
 */
export default function PMTrainingDevelopmentPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "mine" ? "mine" : "team";

  const { data: filters } = useQuery({
    queryKey: ["evaluatorFilters"],
    queryFn: assessmentApi.getEvaluatorFilters,
    staleTime: 5 * 60 * 1000,
    enabled: view === "team",
  });

  const setView = (next) => {
    const nextParams = new URLSearchParams(params);
    if (next === "mine") nextParams.set("tab", "mine");
    else nextParams.delete("tab");
    setParams(nextParams, { replace: true });
  };

  return (
    <div className="space-y-4">
      <Tabs
        items={[
          { key: "team", label: "Team progress", icon: Users2 },
          { key: "mine", label: "My assessments", icon: ClipboardCheck },
        ]}
        value={view}
        onChange={setView}
        right={
          view === "team" && (
            <Badge icon={Eye} title="HR assigns tests, gives retests and extends deadlines">
              View only
            </Badge>
          )
        }
      />
      {view === "team" ? (
        <ResultsAnalyticsTab readOnly assessments={filters?.assessments || []} clusters={filters?.clusters || []} />
      ) : (
        <MyAssessmentsPanel />
      )}
    </div>
  );
}
