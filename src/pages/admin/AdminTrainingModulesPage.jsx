/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, GraduationCap, Play, ShieldCheck, TrendingUp, Users2 } from "lucide-react";
import toast from "react-hot-toast";
import AssessmentsStudioTab, { hasPreviewContent } from "../../components/training/AssessmentsStudioTab";
import ClustersTab from "../../components/training/ClustersTab";
import CourseProgressTab from "../../components/training/CourseProgressTab";
import ProctoredTestRoomModal from "../../components/training/ProctoredTestRoomModal";
import ResultsAnalyticsTab from "../../components/training/ResultsAnalyticsTab";
import TrainingCoursesTab from "../../components/training/TrainingCoursesTab";
import { clusterUsableIn } from "../../components/training/trainingStyles";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Segmented from "../../components/ui/Segmented";
import Tabs from "../../components/ui/Tabs";
import { INITIAL_COURSES } from "../../mock/trainingMockData";
import { assessmentApi, assignmentApi, clusterApi } from "../../services/api";

const SECTIONS = [
  {
    key: "training",
    label: "Training",
    icon: GraduationCap,
    badge: (
      <Badge tone="amber" className="!py-px !text-[11.2px]">
        In development
      </Badge>
    ),
  },
  { key: "assessment", label: "Assessment", icon: ShieldCheck },
];

export default function AdminTrainingModulesPage({ defaultSection = "training" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get("section") || defaultSection;
  const isAssessment = section === "assessment";
  const tab = searchParams.get("tab") || (isAssessment ? "studio" : "catalog");

  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [preview, setPreview] = useState(null);

  // The cards, the editor and the preview read the questions from this list,
  // so it asks for them (the plain list leaves them out).
  const { data: tests = [], isLoading: testsLoading } = useQuery({
    queryKey: ["assessments"],
    queryFn: () => assessmentApi.list({ include_config: true }),
    staleTime: 30_000,
  });
  const { data: clusters = [], isLoading: clustersLoading } = useQuery({
    queryKey: ["clusters"],
    queryFn: () => clusterApi.list(),
    staleTime: 30_000,
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments", "assessment"],
    queryFn: () => assignmentApi.list({ assignment_type: "assessment" }),
    enabled: isAssessment,
    staleTime: 30_000,
  });
  // Only the number next to "Progress and logs".
  const { data: enrollments } = useQuery({
    queryKey: ["adminEnrollments", { total: true }],
    queryFn: () => assessmentApi.getAdminEnrollments({ pageSize: 1 }),
    enabled: isAssessment,
    staleTime: 30_000,
  });

  // One list for everything; each section only sees the clusters meant for it.
  const sectionClusters = useMemo(() => clusters.filter((c) => clusterUsableIn(c, section)), [clusters, section]);

  const open = (params) => {
    const next = new URLSearchParams(searchParams);
    next.delete("course");
    next.delete("module");
    Object.entries(params).forEach(([key, value]) => next.set(key, value));
    setSearchParams(next);
  };
  const openSection = (key) => open({ section: key, tab: key === "assessment" ? "studio" : "catalog" });

  const launchPreview = (test) => {
    if (!hasPreviewContent(test)) {
      toast.error("Add questions or a typing passage first");
      return;
    }
    setPreview(test);
  };

  const views = isAssessment
    ? [
        { key: "studio", label: "Assessments", icon: ShieldCheck, count: tests.length },
        { key: "clusters", label: "Clusters", icon: Users2, count: sectionClusters.length },
        { key: "scorecards", label: "Progress and logs", icon: Award, count: enrollments?.summary?.total },
      ]
    : [
        { key: "catalog", label: "Courses", icon: BookOpen, count: courses.length },
        { key: "clusters", label: "Clusters", icon: Users2, count: sectionClusters.length },
        { key: "progress", label: "Trainee progress", icon: TrendingUp },
      ];

  return (
    <div className="space-y-4">
      <Tabs
        className="-mt-[5px]"
        label="Section"
        items={SECTIONS}
        value={section}
        onChange={openSection}
        right={
          <>
            <Segmented accent label="View" items={views} value={tab} onChange={(key) => open({ tab: key })} />
            {isAssessment && (
              <Button
                variant="outline"
                disabled={!tests.some(hasPreviewContent)}
                onClick={() => launchPreview(tests.find(hasPreviewContent))}
                className="!min-h-[37px] !px-3 !text-[12px] !text-brand-dark"
              >
                <Play className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                Preview as candidate
              </Button>
            )}
          </>
        }
      />

      {tab === "clusters" ? (
        <ClustersTab
          key={section}
          clusters={sectionClusters}
          isLoading={clustersLoading}
          section={section}
          assessments={tests}
          assignments={assignments}
        />
      ) : isAssessment ? (
        tab === "scorecards" ? (
          <ResultsAnalyticsTab assessments={tests} clusters={sectionClusters} />
        ) : (
          <AssessmentsStudioTab
            tests={tests}
            isLoading={testsLoading}
            clusters={sectionClusters}
            assignments={assignments}
            onLaunchDemo={launchPreview}
          />
        )
      ) : tab === "progress" ? (
        <CourseProgressTab clusters={sectionClusters} />
      ) : (
        <TrainingCoursesTab
          clusters={sectionClusters}
          courses={courses}
          onChangeCourses={setCourses}
          onOpenAssessment={() => openSection("assessment")}
        />
      )}

      {preview && <ProctoredTestRoomModal test={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
