/* eslint-disable react/prop-types */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Bell, Calendar, Clock, PenSquare, Plus, RotateCcw, Send, UserCheck, Users2 } from "lucide-react";
import toast from "react-hot-toast";
import { assessmentApi, assignmentApi, clusterApi } from "../../services/api";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ChoiceMenu from "../ui/ChoiceMenu";
import ConfirmDialog from "../ui/ConfirmDialog";
import EmptyState from "../ui/EmptyState";
import IconButton from "../ui/IconButton";
import LoadingSpinner from "../ui/LoadingSpinner";
import Pagination from "../ui/Pagination";
import SearchBar from "../ui/SearchBar";
import { toneOf } from "../ui/tones";
import UserAvatar from "../ui/UserAvatar";
import { AssignDialog, RestoreDialog } from "./AssignDialogs";
import { CardHeader, StackBar } from "./BoardCard";
import { ClusterFormDialog, ExtendDialog, RosterDialog, ScopeBadges } from "./ClusterDialogs";
import { clusterScopeLabel, clusterUsableIn, deadlineDay, dueText, getClusterScopes, plural, testTypeMeta } from "./trainingStyles";

const PAGE_SIZE = 5;
const FACES = 7;
const FACE_TONES = ["brand", "blue", "violet"];

const problem = (err, fallback) => (typeof err?.response?.data?.detail === "string" ? err.response.data.detail : fallback);
const percent = (n, of) => (of ? Math.round((n / of) * 100) : 0);

/** Faces of the people who have not taken the test yet. */
function PendingFaces({ assignment, count }) {
  const { data } = useQuery({
    queryKey: ["adminEnrollments", { pendingIn: assignment.id }],
    queryFn: () =>
      assessmentApi.getAdminEnrollments({
        status: "assigned",
        clusterId: assignment.cluster_id,
        assessmentId: assignment.assessment_id,
        pageSize: FACES,
      }),
    staleTime: 30_000,
  });
  const people = (data?.items || []).slice(0, FACES);
  if (people.length === 0) return null;
  const more = count - people.length;
  return (
    <div className="flex pl-0.5">
      {people.map((p, i) => (
        <span key={p.enrollment_id} title={p.employee_name} className="-mr-[7px]">
          <UserAvatar ring src={p.employee_avatar_url} name={p.employee_name} fallbackClassName={toneOf(FACE_TONES[i % 3]).soft} />
        </span>
      ))}
      {more > 0 && (
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full border-2 border-white bg-surface-head text-[11.5px] font-bold text-ink shadow-[0_0_0_1px_#C6CCDD]">
          +{more}
        </span>
      )}
    </div>
  );
}

function AssignmentPanel({ assignment: a, remind, onExtend }) {
  const total = Number(a.total_enrolled || 0);
  const took = Number(a.completed_count || 0);
  const passed = Number(a.passed_count || 0);
  const failed = Math.max(0, took - passed);
  const inProgress = Math.min(Number(a.in_progress_count || 0), Math.max(0, total - took));
  const notStarted = Math.max(0, total - took - inProgress);
  const left = inProgress + notStarted;
  const late = a.deadline && new Date(a.deadline) < new Date();
  const parts = [
    { label: "Passed", value: passed, tone: "green", note: `${percent(passed, took)}% of people who took it` },
    { label: "Failed", value: failed, tone: "red", note: `${percent(failed, took)}% of people who took it` },
    inProgress > 0 && { label: "In progress", value: inProgress, tone: "blue", note: `${percent(inProgress, total)}% of people assigned` },
    { label: "Not started", value: notStarted, tone: "amber", note: `${percent(notStarted, total)}% of people assigned` },
  ].filter(Boolean);
  const sending = remind.isPending && remind.variables?.id === a.id;

  return (
    <div className="flex flex-wrap border-b border-line">
      <div className="flex min-w-0 flex-[1_1_608px] flex-col gap-[13px] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[13.6px] font-semibold text-ink">{a.assessment_title || `Assessment ${a.assessment_id}`}</h3>
          <Badge tone="brand">{testTypeMeta(a.test_type).label}</Badge>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2.5 text-[13.6px] text-muted">
          <strong className="text-[35px] font-bold leading-[1.1] tracking-[-0.03em] text-ink">{percent(took, total)}%</strong>
          <span>
            took the test, <b className="text-ink">{took}</b> of {total} people
          </span>
        </p>
        <StackBar parts={parts} className="h-[19px]" />
        <div className="flex flex-wrap gap-y-3">
          {parts.map((p, i) => (
            <div key={p.label} className={`min-w-[136px] flex-1 leading-[1.4] ${i ? "border-l border-line pl-[18px]" : ""}`}>
              <p className="flex items-center gap-[7px] text-[12px] font-medium text-ink">
                <i className="h-[9px] w-[9px] rounded-[3px]" style={{ background: toneOf(p.tone).hex }} />
                {p.label}
              </p>
              <strong className="block text-[22.4px] font-bold leading-[1.25] text-ink">{p.value}</strong>
              <span className="text-[11.2px] text-muted">{p.note}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-[1_1_304px] flex-col gap-[15px] border-line bg-[#FBFBFD] p-5 xl:max-w-[456px] xl:border-l">
        <div className="flex items-start justify-between gap-2">
          <div className="leading-[1.45]">
            <h3 className="text-[13.6px] font-semibold text-ink">
              {left === 0 ? (total ? "Everyone took the test" : "Nobody is enrolled yet") : `${left} ${left === 1 ? "person" : "people"} still to go`}
            </h3>
            <p className="text-[12px] text-muted">
              {a.relative_due_days ? (
                <>
                  Each person gets <b className="text-ink">{plural(a.relative_due_days, "day")}</b>
                </>
              ) : a.deadline ? (
                late ? (
                  <>
                    The <b className="text-[#A3142D]">deadline</b> was{" "}
                    <b className="rounded bg-rose-50 px-1.5 py-px text-[#A3142D]">{deadlineDay(a.deadline)}</b>
                  </>
                ) : (
                  <>
                    The deadline is <b className="text-ink">{deadlineDay(a.deadline)}</b>
                  </>
                )
              ) : (
                "There is no deadline"
              )}
            </p>
          </div>
          {a.deadline && !a.relative_due_days && left > 0 && (
            <Badge tone={late ? "red" : "brand"} icon={Clock}>
              {dueText(a.deadline)}
            </Badge>
          )}
        </div>
        {left > 0 && <PendingFaces assignment={a} count={left} />}
        <div className="mt-auto flex flex-col gap-[7px]">
          {left > 0 && (
            <Button className="w-full !min-h-[37px]" isLoading={sending} loadingText="Sending..." disabled={remind.isPending} onClick={() => remind.mutate(a)}>
              <Bell className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Remind all {left}
            </Button>
          )}
          {!a.relative_due_days && (
            <Button variant="outline" className="w-full !min-h-[37px]" onClick={() => onExtend(a)}>
              <Calendar className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
              {a.deadline ? "Extend deadline" : "Set a deadline"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ClustersTab({ clusters = [], isLoading = false, assessments = [], assignments = [], section = "assessment" }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null); // {} for a new cluster, { cluster } to edit one
  const [managedId, setManagedId] = useState(null);
  const [extending, setExtending] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [restoring, setRestoring] = useState(null);

  const inArchive = kind === "archived";
  const managed = clusters.find((c) => c.id === managedId);
  const forTests = section === "assessment";

  const { data: archived = [], isLoading: archivedLoading } = useQuery({
    queryKey: ["archivedClusters"],
    queryFn: async () => {
      const all = await clusterApi.list(true);
      return Array.isArray(all) ? all.filter((c) => c.is_archived) : [];
    },
    enabled: inArchive,
    staleTime: 30_000,
  });
  const picker = useQuery({
    queryKey: ["clusterMemberPickerOptions"],
    queryFn: () => clusterApi.getPickerOptions(),
    enabled: !!(form && !form.cluster) || !!(managed && !managed.is_dynamic),
    staleTime: 120_000,
  });
  const { data: members = [], isLoading: membersLoading } = useQuery({
    queryKey: ["clusterMembers", managedId],
    queryFn: () => clusterApi.getMembers(managedId),
    enabled: !!managed,
    staleTime: 30_000,
  });

  const setClusters = (update) => queryClient.setQueryData(["clusters"], (old) => (Array.isArray(old) ? update(old) : old));
  const setAssignments = (update) =>
    queryClient.setQueriesData({ queryKey: ["assignments"] }, (old) => (Array.isArray(old) ? update(old) : old));
  const countAssignments = (clusterId, by) =>
    setClusters((old) =>
      old.map((c) => (c.id === clusterId ? { ...c, active_assignments_count: Math.max(0, Number(c.active_assignments_count || 0) + by) } : c)),
    );
  const refresh = (...keys) => keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  const failed = (fallback) => (err) => toast.error(problem(err, fallback));

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }) => (id ? clusterApi.update(id, payload) : clusterApi.create(payload)),
    onSuccess: (saved, { id }) => {
      setClusters((old) => (id ? old.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...old]));
      refresh("clusterMembers", "adminEnrollments");
      toast.success(id ? "Cluster updated" : "Cluster created");
      setForm(null);
    },
    onError: failed("Could not save cluster."),
  });
  const addMutation = useMutation({
    mutationFn: ({ clusterId, employeeIds }) => clusterApi.addMembers(clusterId, employeeIds),
    onSuccess: (res) => {
      if (res?.cluster) setClusters((old) => old.map((c) => (c.id === res.cluster.id ? res.cluster : c)));
      refresh("clusterMembers", "adminEnrollments");
      toast.success(res?.detail || "Members added");
    },
    onError: failed("Could not add members."),
  });
  const removeMutation = useMutation({
    mutationFn: ({ clusterId, employeeId }) => clusterApi.removeMember(clusterId, employeeId),
    onSuccess: (res, { clusterId, employeeId }) => {
      if (res?.cluster) setClusters((old) => old.map((c) => (c.id === res.cluster.id ? res.cluster : c)));
      queryClient.setQueryData(["clusterMembers", clusterId], (old) =>
        Array.isArray(old) ? old.filter((m) => m.employee_id !== employeeId) : old,
      );
      refresh("adminEnrollments");
      toast.success("Member removed");
    },
    onError: failed("Could not remove member."),
  });
  const extendMutation = useMutation({
    mutationFn: ({ id, deadline }) => assignmentApi.updateDeadline(id, deadline),
    onSuccess: (updated) => {
      setAssignments((old) => old.map((a) => (a.id === updated.id ? updated : a)));
      refresh("adminEnrollments");
      toast.success("Deadline updated");
      setExtending(null);
    },
    onError: failed("Could not extend the deadline."),
  });
  const deactivateMutation = useMutation({
    mutationFn: (id) => assignmentApi.deactivate(id),
    onSuccess: (_, id) => {
      const clusterId = assignments.find((a) => a.id === id)?.cluster_id;
      setAssignments((old) => old.filter((a) => a.id !== id));
      if (clusterId) countAssignments(clusterId, -1);
      refresh("assessments", "adminEnrollments");
      toast.success("Assignment deactivated");
    },
    onError: failed("Could not deactivate assignment."),
  });
  const assignMutation = useMutation({
    mutationFn: (payload) => assignmentApi.create(payload),
    onSuccess: (created) => {
      setAssignments((old) => [created, ...old]);
      countAssignments(created.cluster_id, 1);
      refresh("assessments", "adminEnrollments");
      toast.success(`Assigned (${created.total_enrolled || 0} enrolled)`);
      setAssigning(null);
    },
    onError: failed("Assignment failed."),
  });
  const remindMutation = useMutation({
    mutationFn: (a) => assessmentApi.sendReminders({ cluster_id: a.cluster_id, assessment_id: a.assessment_id }),
    onSuccess: (res) => toast.success(res?.detail || "Reminders queued"),
    onError: failed("Could not send reminders."),
  });
  const archiveMutation = useMutation({
    mutationFn: (id) => clusterApi.archive(id),
    onSuccess: (_, id) => {
      const item = clusters.find((c) => c.id === id);
      setClusters((old) => old.filter((c) => c.id !== id));
      setAssignments((old) => old.filter((a) => a.cluster_id !== id));
      if (item) {
        queryClient.setQueryData(["archivedClusters"], (old) =>
          Array.isArray(old) ? [{ ...item, is_archived: true, active_assignments_count: 0 }, ...old] : old,
        );
      }
      refresh("assessments", "adminEnrollments");
      toast.success("Cluster archived");
      setArchiving(null);
    },
    onError: failed("Could not archive cluster."),
  });
  const restoreMutation = useMutation({
    mutationFn: ({ id, name, assignments: withAssignments }) => clusterApi.restore(id, { name, restore_assignments: withAssignments }),
    onSuccess: (restored, vars) => {
      queryClient.setQueryData(["archivedClusters"], (old) => (Array.isArray(old) ? old.filter((c) => c.id !== restored.id) : old));
      setClusters((old) =>
        [...old.filter((c) => c.id !== restored.id), restored].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
      );
      if (vars.assignments) refresh("assignments", "assessments", "adminEnrollments");
      toast.success(`Cluster "${restored.name}" restored`);
      setRestoring(null);
    },
  });

  const activeIn = (id) => (forTests ? assignments.filter((a) => a.is_active && a.cluster_id === id) : []);
  const published = assessments.filter((a) => a.status === "published");
  const freeFor = (cluster) => {
    const used = new Set(activeIn(cluster.id).map((a) => a.assessment_id));
    return published.filter((a) => !used.has(a.id));
  };

  const words = query.trim().toLowerCase();
  const source = inArchive ? archived.filter((c) => clusterUsableIn(c, section)) : clusters;
  const shown = source.filter((c) => {
    if (kind === "auto" && !c.is_dynamic) return false;
    if (kind === "manual" && c.is_dynamic) return false;
    const rules = getClusterScopes(c).map(clusterScopeLabel).join(" ") || "Manual roster";
    return !words || `${c.name || ""} ${c.description || ""} ${rules}`.toLowerCase().includes(words);
  });
  const current = Math.min(page, Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const change = (set) => (value) => {
    set(value);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBar placeholder="Search clusters or rules..." value={query} onChange={change(setQuery)} size="lg" width="w-64 max-w-full" />
          <Button size="lg" onClick={() => setForm({})}>
            <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            New cluster
          </Button>
        </div>
        <ChoiceMenu
          icon={Users2}
          name="Clusters"
          value={kind}
          onChange={change(setKind)}
          active={kind !== "all"}
          options={[
            { value: "all", label: "All clusters" },
            { value: "auto", label: "Automatic" },
            { value: "manual", label: "Manual rosters" },
            { value: "archived", label: "Archived" },
          ]}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        {(inArchive ? archivedLoading : isLoading) ? (
          <div className="grid place-items-center py-14">
            <LoadingSpinner size="md" text="Loading clusters..." />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Users2}
            title={words ? "No clusters match" : inArchive ? "No archived clusters" : "No clusters yet"}
            description={
              words
                ? "Try another search"
                : inArchive
                  ? "Clusters you archive are kept here with their members"
                  : `Group people once, then assign ${forTests ? "tests" : "courses"} to all of them`
            }
            action={
              !words &&
              kind === "all" && (
                <Button onClick={() => setForm({})}>
                  <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                  New cluster
                </Button>
              )
            }
          />
        ) : (
          <>
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((c) => {
              const active = activeIn(c.id);
              const count = forTests ? active.length : c.active_assignments_count || 0;
              const free = freeFor(c);
              return (
                <article key={c.id}>
                  <CardHeader
                    icon={Users2}
                    title={c.name}
                    badges={
                      <>
                        <ScopeBadges cluster={c} />
                        {c.is_archived && <Badge>Archived</Badge>}
                      </>
                    }
                    actions={
                      c.is_archived ? (
                        <Button
                          variant="outline"
                          onClick={() => {
                            restoreMutation.reset();
                            setRestoring(c);
                          }}
                        >
                          <RotateCcw className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                          Restore
                        </Button>
                      ) : (
                        <>
                          {forTests && free.length > 0 && active.length > 0 && (
                            <Button className="!px-3" onClick={() => setAssigning(c)}>
                              <Send className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                              Assign
                            </Button>
                          )}
                          <Button variant="outline" className="!px-3" onClick={() => setManagedId(c.id)}>
                            <UserCheck className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                            Roster and schedules
                          </Button>
                          <IconButton icon={PenSquare} variant="brand" label={`Edit ${c.name}`} onClick={() => setForm({ cluster: c })} />
                          <IconButton icon={Archive} label={`Archive ${c.name}`} onClick={() => setArchiving(c)} />
                        </>
                      )
                    }
                  >
                    <b className="text-ink">{c.member_count || 0}</b> {c.member_count === 1 ? "member" : "members"},{" "}
                    <b className="text-ink">{count}</b> active {count === 1 ? "assessment" : "assessments"}
                  </CardHeader>
                  {active.map((a) => (
                    <AssignmentPanel key={a.id} assignment={a} remind={remindMutation} onExtend={setExtending} />
                  ))}
                  {active.length === 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 text-[12.5px] text-muted">
                      <span>
                        {c.is_archived
                          ? "Its members are kept. Nothing is assigned while it is archived."
                          : forTests
                            ? "No assessment is assigned to this cluster yet"
                            : c.description || "Assign courses to this cluster from the Courses view"}
                      </span>
                      {forTests && !c.is_archived && (
                        <Button disabled={free.length === 0} title={free.length === 0 ? "Publish an assessment first" : undefined} onClick={() => setAssigning(c)}>
                          <Send className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                          Assign assessment
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            <Pagination page={current} pageSize={PAGE_SIZE} total={shown.length} onChange={setPage} />
          </>
        )}
      </section>

      {form && (
        <ClusterFormDialog
          cluster={form.cluster}
          section={section}
          picker={picker}
          isPending={saveMutation.isPending}
          onSubmit={(payload) => saveMutation.mutate({ id: form.cluster?.id, payload })}
          onClose={() => setForm(null)}
        />
      )}
      {managed && (
        <RosterDialog
          cluster={managed}
          assignments={activeIn(managed.id)}
          members={members}
          membersLoading={membersLoading}
          picker={picker}
          addMutation={addMutation}
          removeMutation={removeMutation}
          deactivateMutation={deactivateMutation}
          onExtend={setExtending}
          onClose={() => setManagedId(null)}
        />
      )}
      {extending && (
        <ExtendDialog
          assignment={extending}
          isPending={extendMutation.isPending}
          onSubmit={(deadline) => extendMutation.mutate({ id: extending.id, deadline })}
          onClose={() => setExtending(null)}
        />
      )}
      {assigning && (
        <AssignDialog
          title="Assign assessment"
          subtitle={assigning.name}
          label="Assessment"
          options={freeFor(assigning).map((a) => ({ value: String(a.id), label: a.title, hint: `${a.duration_minutes} min` }))}
          isPending={assignMutation.isPending}
          onSubmit={(assessmentId, schedule) => assignMutation.mutate({ cluster_id: assigning.id, assessment_id: assessmentId, ...schedule })}
          onClose={() => setAssigning(null)}
        />
      )}
      {restoring && (
        <RestoreDialog
          kind="cluster"
          item={restoring}
          takenNames={clusters.map((c) => c.name)}
          error={restoreMutation.isError ? problem(restoreMutation.error, "Could not restore cluster.") : ""}
          isPending={restoreMutation.isPending}
          onSubmit={({ name, assignments: withAssignments }) => restoreMutation.mutate({ id: restoring.id, name, assignments: withAssignments })}
          onClose={() => setRestoring(null)}
        />
      )}
      <ConfirmDialog
        isOpen={!!archiving}
        onClose={() => setArchiving(null)}
        onConfirm={() => archiveMutation.mutate(archiving.id)}
        isPending={archiveMutation.isPending}
        title="Archive cluster"
        message={`"${archiving?.name || ""}" will be archived and its active assignments stopped. Finished scores are kept.`}
        details="People who have not started a test from this cluster will no longer have it."
        confirmText="Archive"
      />
    </div>
  );
}
