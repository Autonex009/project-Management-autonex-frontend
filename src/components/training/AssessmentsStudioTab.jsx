/* eslint-disable react/prop-types */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Archive, Camera, Check, CheckCircle2, Clock, Keyboard, ListChecks, PenSquare, Percent, Play, Plus,
  RefreshCw, RotateCcw, Send, ShieldCheck, Target, Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import { assessmentApi, assignmentApi } from "../../services/api";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ChoiceMenu from "../ui/ChoiceMenu";
import ConfirmDialog from "../ui/ConfirmDialog";
import DialogHeader from "../ui/DialogHeader";
import EmptyState from "../ui/EmptyState";
import Field from "../ui/Field";
import LoadingSpinner from "../ui/LoadingSpinner";
import Modal from "../ui/Modal";
import Pagination from "../ui/Pagination";
import RowMenu from "../ui/RowMenu";
import SearchBar from "../ui/SearchBar";
import Segmented from "../ui/Segmented";
import Toggle from "../ui/Toggle";
import { tileOf, toneOf } from "../ui/tones";
import { AssignDialog, RestoreDialog } from "./AssignDialogs";
import { CardHeader, SectionTitle, StackBar } from "./BoardCard";
import EditTestDrawer from "./EditTestDrawer";
import { deadlineDay, plural, testTypeMeta } from "./trainingStyles";

const PAGE_SIZE = 5;
const GROUPS_SHOWN = 8;
const STATUS = {
  published: { label: "Published", tone: "green" },
  draft: { label: "Draft", tone: "amber" },
  archived: { label: "Archived", tone: "neutral" },
};
const NEW_TEST = {
  title: "",
  description: "",
  test_type: "mcq",
  duration_minutes: 20,
  passing_score: 70,
  max_attempts: 1,
  require_camera: true,
  max_tab_switches: 3,
};

const countWords = (text) => (String(text || "").trim() ? String(text).trim().split(/\s+/).length : 0);
const groupsOf = (test) => (Array.isArray(test?.test_config?.categories) ? test.test_config.categories : []);
const problem = (err, fallback) => (typeof err?.response?.data?.detail === "string" ? err.response.data.detail : fallback);
const clamp = (value, low, high, fallback) => Math.max(low, Math.min(high, Number(value) || fallback));

/** True when there is something to show in the candidate preview. */
export function hasPreviewContent(test) {
  if (!test) return false;
  if (test.test_type === "typing") return countWords(test.test_config?.passage_text) > 0;
  return groupsOf(test).some((g) => g.questions?.length > 0);
}

/** True when the test has all it needs to be published. */
function isReady(test) {
  const cfg = test?.test_config || {};
  if (test?.test_type === "typing") {
    return countWords(cfg.passage_text) >= 20 && Number(cfg.target_wpm || 0) > 0 && Number(cfg.min_accuracy_percent || 0) > 0;
  }
  const groups = groupsOf(test);
  return groups.length > 0 && groups.every((g) => Number(g.pick_count || 0) >= 1 && (g.questions?.length || 0) >= Number(g.pick_count));
}

function rulesOf(test) {
  const cfg = test.test_config || {};
  const typing = test.test_type === "typing";
  const questions = test.questions_count ?? groupsOf(test).reduce((n, g) => n + Math.max(0, Number(g.pick_count || 0)), 0);
  const switches = Number(test.proctoring_config?.max_tab_switches ?? 99);
  const attempts = test.max_attempts || 1;
  return [
    typing
      ? { icon: Keyboard, tone: "brand", value: countWords(cfg.passage_text), label: "words" }
      : { icon: ListChecks, tone: "brand", value: questions, label: questions === 1 ? "question" : "questions" },
    { icon: Clock, tone: "blue", value: `${test.duration_minutes} min`, label: "time limit" },
    typing
      ? { icon: Zap, tone: "green", value: `${cfg.target_wpm || 40} WPM`, label: `${cfg.min_accuracy_percent || 90}% accuracy` }
      : { icon: Target, tone: "green", value: test.passing_score == null ? "None" : `${test.passing_score}%`, label: "to pass" },
    { icon: RefreshCw, tone: "violet", value: attempts, label: attempts === 1 ? "attempt" : "attempts" },
    { icon: Camera, tone: "amber", value: test.proctoring_config?.require_camera ? "On" : "Off", label: "camera" },
    { icon: ShieldCheck, tone: "red", value: switches >= 99 ? "No limit" : switches, label: switches === 1 ? "tab switch" : "tab switches" },
  ];
}

const column = "flex flex-col gap-3 px-5 py-[18px]";

function Rules({ test }) {
  return (
    <div className={column}>
      <SectionTitle>Test rules</SectionTitle>
      <div className="grid flex-1 grid-cols-3 gap-[7px]">
        {rulesOf(test).map((r) => {
          const Icon = r.icon;
          return (
            <div key={r.label} className={`flex min-h-[91px] flex-col justify-between rounded-[10px] border p-[11px] ${tileOf(r.tone)}`}>
              <Icon className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
              <div className="leading-[1.25]">
                <strong className="block text-[16px] font-bold">{r.value}</strong>
                <span className="text-[11.2px] text-ink">{r.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Groups({ test }) {
  const [all, setAll] = useState(false);
  const typing = test.test_type === "typing";
  const groups = groupsOf(test);
  const most = Math.max(1, ...groups.map((g) => Number(g.pick_count) || 0));
  const text = String(test.test_config?.passage_text || "").trim();
  return (
    <div className={column}>
      <SectionTitle aside={typing ? "" : plural(groups.length, "group")}>{typing ? "Typing passage" : "Questions by group"}</SectionTitle>
      {typing ? (
        <p className="line-clamp-[8] text-[12.5px] leading-[1.6] text-muted">{text || "No passage yet. Open Configure to add one."}</p>
      ) : groups.length === 0 ? (
        <p className="text-[12.5px] text-muted">No questions yet. Open Configure to add them.</p>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-2">
          {(all ? groups : groups.slice(0, GROUPS_SHOWN)).map((g, i) => (
            <div key={g.category_id || i} className="flex items-center gap-2 text-[12px] leading-[1.35]">
              <span className="w-[148px] shrink-0 truncate" title={g.name}>
                {g.name || `Group ${i + 1}`}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded bg-[#E9ECF4]">
                <div className="h-2 origin-left animate-grow-x rounded bg-brand" style={{ width: `${((Number(g.pick_count) || 0) / most) * 100}%` }} />
              </div>
              <strong className="w-[22px] text-right font-bold">{g.pick_count || 0}</strong>
            </div>
          ))}
          {groups.length > GROUPS_SHOWN && (
            <button type="button" onClick={() => setAll(!all)} className="cursor-pointer self-start text-[12px] font-semibold text-brand-dark hover:underline">
              {all ? "Show fewer" : `Show all ${groups.length}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Results({ test, assignments }) {
  // Same totals as the "Progress and logs" view, for this test only.
  const { data, isLoading, isError } = useQuery({
    queryKey: ["adminEnrollments", { summaryOf: test.id }],
    queryFn: () => assessmentApi.getAdminEnrollments({ assessmentId: test.id, pageSize: 1 }),
    staleTime: 30_000,
  });
  const s = data?.summary || {};
  const total = s.total || 0;
  const took = s.attempted || 0;
  const notStarted = s.not_started || 0;
  const inProgress = Math.max(0, total - took - notStarted);
  const parts = [
    { label: "Passed", value: s.latest_passed || 0, tone: "green" },
    { label: "Failed", value: s.latest_failed || 0, tone: "red" },
    inProgress > 0 && { label: "In progress", value: inProgress, tone: "blue" },
    { label: "Not started", value: notStarted, tone: "amber" },
  ].filter(Boolean);
  const dates = assignments.filter((a) => a.deadline).map((a) => a.deadline).sort();
  const due = dates.length
    ? `Due ${deadlineDay(dates[dates.length - 1])}`
    : assignments.length
      ? `${plural(assignments[0].relative_due_days || 0, "day")} to finish`
      : "Not assigned";

  return (
    <div className={column}>
      <SectionTitle aside={due}>Results so far</SectionTitle>
      {isLoading ? (
        <LoadingSpinner size="sm" text="Loading results" />
      ) : isError ? (
        <p className="text-[12.5px] text-muted">Couldn&apos;t load the results</p>
      ) : (
        <>
          <p className="flex items-baseline gap-[7px] text-[13px] text-muted">
            <strong className="text-[27px] font-bold leading-[1.1] tracking-[-0.02em] text-ink">{took}</strong>
            of {total} people took it
          </p>
          <StackBar parts={parts} />
          <div className="flex flex-col gap-1.5">
            {parts.map((p) => {
              const t = toneOf(p.tone);
              return (
                <div key={p.label} className={`flex items-center gap-2 rounded-lg px-2.5 py-[6px] text-[12px] ${t.tint}`}>
                  <i className={`h-[7px] w-[7px] rounded-full ${t.dot}`} />
                  <span className="flex-1">{p.label}</span>
                  <strong className="font-bold">{p.value}</strong>
                  <span className="w-[36px] text-right text-muted">{total ? Math.round((p.value / total) * 100) : 0}%</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function NewTestDialog({ isPending, onCreate, onClose }) {
  const [form, setForm] = useState(NEW_TEST);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const typing = form.test_type === "typing";
  const number = (key, props) => (
    <input id={`test-${key}`} type="number" className="input" value={form[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} />
  );

  const submit = (e) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      toast.error("Please enter a title (min 2 characters).");
      return;
    }
    onCreate({
      title: form.title.trim(),
      description: form.description.trim() || null,
      test_type: form.test_type,
      duration_minutes: clamp(form.duration_minutes, 1, 240, 20),
      passing_score:
        form.passing_score === "" ? (typing ? null : 70) : Math.max(0, Math.min(100, Number(form.passing_score))),
      max_attempts: clamp(form.max_attempts, 1, 10, 1),
      proctoring_config: {
        require_camera: form.require_camera,
        max_tab_switches: clamp(form.max_tab_switches, 1, 99, 99),
      },
      test_config: typing
        ? { passage_text: "", target_wpm: 40, min_accuracy_percent: 90 }
        : { mode: "category_pooled", shuffle_questions: true, shuffle_options: true, categories: [] },
    });
  };

  return (
    <Modal isOpen onClose={onClose} size="lg">
      <DialogHeader icon={ShieldCheck} title="New assessment" subtitle="Starts as a draft. You add the questions next." onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Title" htmlFor="test-title" required>
            <input id="test-title" required className="input" placeholder="QA onboarding assessment" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Description" htmlFor="test-description">
            <input id="test-description" className="input" placeholder="What it covers" value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <Field label="Type">
            <Segmented
              full
              accent
              label="Type"
              items={[
                { key: "mcq", label: "Multiple choice", icon: ListChecks },
                { key: "typing", label: "Typing", icon: Keyboard },
              ]}
              value={form.test_type}
              onChange={(test_type) => set({ test_type, passing_score: test_type === "typing" ? "" : 70 })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Minutes" icon={Clock} htmlFor="test-duration_minutes">
              {number("duration_minutes", { min: 1, max: 240 })}
            </Field>
            <Field label={typing ? "Pass score % (optional)" : "Pass score %"} icon={Percent} htmlFor="test-passing_score">
              {number("passing_score", { min: 0, max: 100, placeholder: typing ? "Uses speed and accuracy" : "70" })}
            </Field>
            <Field label="Attempts" icon={RefreshCw} htmlFor="test-max_attempts">
              {number("max_attempts", { min: 1, max: 10 })}
            </Field>
            <Field label="Tab switches" icon={ShieldCheck} htmlFor="test-max_tab_switches" hint="99 means no limit">
              {number("max_tab_switches", { min: 1, max: 99 })}
            </Field>
          </div>
          <Toggle icon={Camera} on={form.require_camera} onChange={(require_camera) => set({ require_camera })}>
            Camera required
          </Toggle>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Creating...">
            Create and configure
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

export default function AssessmentsStudioTab({ tests: activeTests = [], isLoading: activeLoading = false, clusters = [], assignments = [], onLaunchDemo }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [restoring, setRestoring] = useState(null);

  const inArchive = status === "archived";
  const { data: archived = [], isLoading: archivedLoading } = useQuery({
    queryKey: ["archivedAssessments"],
    queryFn: () => assessmentApi.list({ include_config: true, status: "archived" }),
    enabled: inArchive,
    staleTime: 30_000,
  });
  const tests = inArchive ? archived : activeTests;

  const setTests = (update) =>
    queryClient.setQueryData(["assessments"], (old) => (Array.isArray(old) ? update(old) : old));
  const refresh = (...keys) => keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));

  const createMutation = useMutation({
    mutationFn: (payload) => assessmentApi.create(payload),
    onSuccess: (created) => {
      setTests((old) => [created, ...old]);
      toast.success("Draft created. Add the questions next.");
      setCreating(false);
      setEditing(created);
    },
    onError: (err) => toast.error(problem(err, "Could not create assessment.")),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) => assessmentApi.update(id, { status: nextStatus }),
    onSuccess: (updated) => {
      setTests((old) => old.map((a) => (a.id === updated.id ? updated : a)));
      toast.success(updated.status === "published" ? "Assessment published" : "Moved back to draft");
    },
    onError: (err) => toast.error(problem(err, "Could not change the status. Check that every group has enough questions.")),
  });

  const archiveMutation = useMutation({
    mutationFn: (id) => assessmentApi.archive(id),
    onSuccess: (_, id) => {
      const item = activeTests.find((a) => a.id === id);
      setTests((old) => old.filter((a) => a.id !== id));
      if (item) {
        queryClient.setQueryData(["archivedAssessments"], (old) => (Array.isArray(old) ? [{ ...item, status: "archived" }, ...old] : old));
      }
      refresh("assignments", "clusters", "adminEnrollments");
      toast.success("Assessment archived");
      setArchiving(null);
    },
    onError: (err) => toast.error(problem(err, "Could not archive assessment.")),
  });

  const restoreMutation = useMutation({
    mutationFn: ({ id, title, publish, assignments: withAssignments }) =>
      assessmentApi.restore(id, { title, restore_to: publish ? "published" : "draft", restore_assignments: withAssignments }),
    onSuccess: (restored, vars) => {
      queryClient.setQueryData(["archivedAssessments"], (old) => (Array.isArray(old) ? old.filter((a) => a.id !== restored.id) : old));
      if (vars.assignments) refresh("assessments", "assignments", "clusters", "adminEnrollments");
      else setTests((old) => [restored, ...old.filter((a) => a.id !== restored.id)]);
      toast.success(restored.status === "published" ? "Assessment restored and published" : "Assessment restored as a draft");
      setRestoring(null);
    },
  });

  const assignMutation = useMutation({
    mutationFn: (payload) => assignmentApi.create(payload),
    onSuccess: (created) => {
      queryClient.setQueriesData({ queryKey: ["assignments"] }, (old) => (Array.isArray(old) ? [created, ...old] : [created]));
      queryClient.setQueryData(["clusters"], (old) =>
        Array.isArray(old)
          ? old.map((c) => (c.id === created.cluster_id ? { ...c, active_assignments_count: Number(c.active_assignments_count || 0) + 1 } : c))
          : old,
      );
      refresh("adminEnrollments");
      toast.success(`Assigned to ${created.cluster_name || "cluster"} (${created.total_enrolled || 0} enrolled)`);
      setAssigning(null);
    },
    onError: (err) => toast.error(problem(err, "Assignment failed.")),
  });

  const words = query.trim().toLowerCase();
  const shown = tests.filter(
    (t) =>
      (type === "all" || t.test_type === type) &&
      (status === "all" || t.status === status) &&
      (!words || `${t.title || ""} ${t.description || ""}`.toLowerCase().includes(words)),
  );
  const narrowed = !!words || type !== "all" || status !== "all";
  const current = Math.min(page, Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const change = (set) => (value) => {
    set(value);
    setPage(1);
  };
  const loading = inArchive ? archivedLoading : activeLoading;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBar placeholder="Search assessments..." value={query} onChange={change(setQuery)} size="lg" width="w-64 max-w-full" />
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            New assessment
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChoiceMenu
            icon={ListChecks}
            name="Type"
            value={type}
            onChange={change(setType)}
            active={type !== "all"}
            options={[
              { value: "all", label: "All types" },
              { value: "mcq", label: "Multiple choice" },
              { value: "typing", label: "Typing" },
            ]}
          />
          <ChoiceMenu
            icon={Check}
            name="Status"
            value={status}
            onChange={change(setStatus)}
            active={status !== "all"}
            options={[
              { value: "all", label: "All statuses" },
              ...Object.entries(STATUS).map(([value, { label }]) => ({ value, label })),
            ]}
          />
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        {loading ? (
          <div className="grid place-items-center py-14">
            <LoadingSpinner size="md" text="Loading assessments..." />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={narrowed ? "No assessments match" : "No assessments yet"}
            description={narrowed ? "Try another search or filter" : "Create one, add its questions, then assign it to a cluster"}
            action={
              narrowed ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setType("all");
                    setStatus("all");
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button onClick={() => setCreating(true)}>New assessment</Button>
              )
            }
          />
        ) : (
          <>
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((test) => {
              const published = test.status === "published";
              const state = STATUS[test.status] || STATUS.draft;
              return (
                <article key={test.id} className="border-b border-line">
                  <CardHeader
                    icon={ShieldCheck}
                    title={test.title}
                    badges={
                      <>
                        <Badge tone="brand">{testTypeMeta(test.test_type).label}</Badge>
                        <Badge tone={state.tone}>{state.label}</Badge>
                        {test.status === "draft" && !isReady(test) && <Badge tone="amber">Needs questions</Badge>}
                        <span className="text-[12px] text-muted">v{test.version || 1}</span>
                      </>
                    }
                    actions={
                      test.status === "archived" ? (
                        <Button
                          variant="outline"
                          onClick={() => {
                            restoreMutation.reset();
                            setRestoring(test);
                          }}
                        >
                          <RotateCcw className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                          Restore
                        </Button>
                      ) : (
                        <>
                          <Button variant="outline" className="!px-3" onClick={() => setEditing(test)}>
                            <PenSquare className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                            Configure
                          </Button>
                          <Button
                            className="!px-3"
                            disabled={!published || clusters.length === 0}
                            title={!published ? "Publish it before you assign it" : clusters.length === 0 ? "Create a cluster first" : "Assign to a cluster"}
                            onClick={() => setAssigning(test)}
                          >
                            <Send className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                            Assign
                          </Button>
                          <RowMenu
                            label={`Actions for ${test.title}`}
                            items={[
                              hasPreviewContent(test) && { label: "Preview as candidate", icon: Play, onClick: () => onLaunchDemo?.(test) },
                              {
                                label: published ? "Revert to draft" : "Publish",
                                icon: published ? AlertTriangle : CheckCircle2,
                                disabled: statusMutation.isPending,
                                onClick: () => statusMutation.mutate({ id: test.id, nextStatus: published ? "draft" : "published" }),
                              },
                              { label: "Archive", icon: Archive, danger: true, onClick: () => setArchiving(test) },
                            ]}
                          />
                        </>
                      )
                    }
                  >
                    {test.description || "No description"}
                  </CardHeader>
                  <div className="-mb-px -mr-px grid [grid-template-columns:repeat(auto-fit,minmax(min(336px,100%),1fr))] [&>*]:border-b [&>*]:border-r [&>*]:border-line">
                    <Rules test={test} />
                    <Groups test={test} />
                    <Results test={test} assignments={assignments.filter((a) => a.assessment_id === test.id && a.is_active)} />
                  </div>
                </article>
              );
            })}
            <Pagination page={current} pageSize={PAGE_SIZE} total={shown.length} onChange={setPage} />
          </>
        )}
      </section>

      {editing && <EditTestDrawer test={editing} onClose={() => setEditing(null)} />}
      {creating && <NewTestDialog isPending={createMutation.isPending} onCreate={createMutation.mutate} onClose={() => setCreating(false)} />}
      {assigning && (
        <AssignDialog
          title="Assign assessment"
          subtitle={assigning.title}
          label="Cluster"
          options={clusters.map((c) => ({ value: String(c.id), label: c.name, hint: plural(c.member_count || 0, "member") }))}
          isPending={assignMutation.isPending}
          onSubmit={(clusterId, schedule) => assignMutation.mutate({ cluster_id: clusterId, assessment_id: assigning.id, ...schedule })}
          onClose={() => setAssigning(null)}
        />
      )}
      {restoring && (
        <RestoreDialog
          kind="assessment"
          item={restoring}
          takenNames={activeTests.map((t) => t.title)}
          canPublish={isReady(restoring)}
          error={restoreMutation.isError ? problem(restoreMutation.error, "Could not restore assessment.") : ""}
          isPending={restoreMutation.isPending}
          onSubmit={({ name, publish, assignments: withAssignments }) =>
            restoreMutation.mutate({ id: restoring.id, title: name, publish, assignments: withAssignments })
          }
          onClose={() => setRestoring(null)}
        />
      )}
      <ConfirmDialog
        isOpen={!!archiving}
        onClose={() => setArchiving(null)}
        onConfirm={() => archiveMutation.mutate(archiving.id)}
        isPending={archiveMutation.isPending}
        title="Archive assessment"
        message={`"${archiving?.title || ""}" will be removed from active assignments. Finished scores and logs are kept.`}
        confirmText="Archive"
      />
    </div>
  );
}
