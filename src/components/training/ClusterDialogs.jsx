/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { Calendar, Check, Clock, Plus, RefreshCw, Trash2, UserCheck, Users2, X, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { formatDisplayName } from "../../utils/displayName";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import DialogHeader from "../ui/DialogHeader";
import Dropdown from "../ui/Dropdown";
import Field from "../ui/Field";
import IconButton from "../ui/IconButton";
import LoadingSpinner from "../ui/LoadingSpinner";
import Modal from "../ui/Modal";
import SearchBar from "../ui/SearchBar";
import Segmented from "../ui/Segmented";
import UserAvatar from "../ui/UserAvatar";
import { endOfDay } from "./AssignDialogs";
import { AUTO_CLUSTER_SCOPES, CLUSTER_PURPOSES, clusterScopeLabel, deadlineDay, getClusterScopes, plural } from "./trainingStyles";

const today = () => format(new Date(), "yyyy-MM-dd");
const NO_FILTERS = { text: "", idle: false, sheet: "", designation: "", skill: "", type: "" };
const link = "cursor-pointer text-[12.5px] font-semibold hover:underline";

/** Pills that say how people get into a cluster. */
export function ScopeBadges({ cluster }) {
  const scopes = getClusterScopes(cluster);
  if (scopes.length === 0) {
    return (
      <Badge icon={Users2}>Manual roster</Badge>
    );
  }
  return scopes.map((s) => (
    <Badge key={s} tone="brand" icon={RefreshCw}>
      {clusterScopeLabel(s)}
      {s === "new_joiners" && cluster.joined_on_or_after ? ` since ${deadlineDay(`${cluster.joined_on_or_after}T00:00:00`)}` : ""}
    </Badge>
  ));
}

/** Finds people by sheet, role, skill or type and adds whole groups at once. */
function MemberPicker({ data, isLoading, selected, onChange, exclude }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const people = useMemo(() => (data?.employees || []).filter((e) => !exclude?.has(e.id)), [data, exclude]);
  const sheets = data?.daily_sheets || [];
  const sheetNames = useMemo(() => new Map((data?.daily_sheets || []).map((s) => [s.id, s.name])), [data]);
  const picked = new Set(selected);

  const words = filters.text.trim().toLowerCase();
  const matching = people.filter(
    (e) =>
      (!filters.idle || e.is_idle) &&
      (!filters.sheet || (e.daily_sheet_ids || []).includes(Number(filters.sheet))) &&
      (!filters.designation || e.designation === filters.designation) &&
      (!filters.type || e.employee_type === filters.type) &&
      (!filters.skill || (e.skills || []).includes(filters.skill)) &&
      (!words || [e.name, e.email, e.designation, ...(e.skills || [])].join(" ").toLowerCase().includes(words)),
  );
  const toAdd = matching.filter((e) => !picked.has(e.id)).map((e) => e.id);
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const menu = (key, all, options, search) => (
    <Dropdown
      value={filters[key]}
      onChange={(v) => set({ [key]: v })}
      searchable
      searchPlaceholder={search}
      placeholder={all}
      optionsClassName="w-64"
      options={[{ value: "", label: all }, ...options]}
    />
  );
  const plain = (list) => (list || []).map((v) => ({ value: v, label: v }));

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="space-y-2.5 border-b border-line bg-surface p-3">
        <div className="grid gap-2 sm:grid-cols-3">
          <SearchBar placeholder="Name, role or skill" value={filters.text} onChange={(text) => set({ text })} width="w-full" clearable />
          {menu("sheet", "All daily sheets", sheets.map((s) => ({
            value: String(s.id),
            label: `${s.name}${s.main_project_name ? ` (${s.main_project_name})` : ""}, ${s.active_member_count || 0}`,
          })), "Search daily sheets")}
          {menu("designation", "All designations", plain(data?.designations), "Search designations")}
          {menu("skill", "All skills", plain(data?.skills), "Search skills")}
          {menu("type", "All employment types", plain(data?.employee_types), "Search types")}
          <button
            type="button"
            aria-pressed={filters.idle}
            onClick={() => set({ idle: !filters.idle })}
            className={`flex h-[37px] cursor-pointer items-center justify-between rounded-control border px-3 text-[13px] transition-colors ${
              filters.idle ? "border-brand-line bg-brand-soft font-semibold text-brand-dark" : "border-line bg-white text-ink"
            }`}
          >
            Idle only
            <b>{people.filter((e) => e.is_idle).length}</b>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
          <span>
            <b className="text-ink">{matching.length}</b> matching, <b className="text-brand-dark">{selected.length}</b> selected
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {filtered && (
              <button type="button" className={`${link} text-brand-dark`} onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </button>
            )}
            {matching.some((e) => picked.has(e.id)) && (
              <button
                type="button"
                className={`${link} text-[#A3142D]`}
                onClick={() => {
                  const drop = new Set(matching.map((e) => e.id));
                  onChange(selected.filter((id) => !drop.has(id)));
                }}
              >
                {filtered ? "Unselect matching" : "Clear selection"}
              </button>
            )}
            <Button size="sm" disabled={toAdd.length === 0} onClick={() => onChange([...selected, ...toAdd])}>
              <Plus className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
              Select {toAdd.length}
            </Button>
          </div>
        </div>
      </div>

      <div className="h-60 divide-y divide-line-faint overflow-y-auto bg-white">
        {isLoading ? (
          <div className="grid place-items-center py-10">
            <LoadingSpinner size="sm" text="Loading people" />
          </div>
        ) : matching.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-muted">Nobody matches these filters</p>
        ) : (
          matching.map((e) => {
            const on = picked.has(e.id);
            const theirSheets = (e.daily_sheet_ids || []).map((id) => sheetNames.get(id)).filter(Boolean);
            return (
              <label key={e.id} className={`flex cursor-pointer items-center gap-2.5 px-3 py-[7px] text-[12.5px] ${on ? "bg-brand-soft" : "hover:bg-surface"}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => onChange(on ? selected.filter((id) => id !== e.id) : [...selected, e.id])}
                  className="h-[14px] w-[14px] shrink-0 accent-brand"
                />
                <UserAvatar src={e.avatar_url} name={e.name} size="sm" />
                <span className="min-w-0 flex-1 leading-[1.35]">
                  <span className="block truncate font-semibold text-ink" title={e.name}>
                    {formatDisplayName(e.name) || e.name}
                  </span>
                  <span className="block truncate text-[11.5px] text-muted">
                    {[e.designation || e.employee_type || "Employee", ...(e.skills || []).slice(0, 2)].join(", ")}
                  </span>
                </span>
                {e.is_idle ? (
                  <Badge tone="amber" size="sm" dot>
                    Idle
                  </Badge>
                ) : (
                  <span className="max-w-[40%] truncate text-[12px] text-muted" title={theirSheets.join(", ")}>
                    {theirSheets[0]}
                    {theirSheets.length > 1 && ` +${theirSheets.length - 1}`}
                  </span>
                )}
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

const Option = ({ on, square = false, title, hint, role, onClick }) => (
  <button
    type="button"
    role={role}
    aria-checked={on}
    onClick={onClick}
    className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 text-left text-[12.5px] transition-colors ${
      on ? "border-brand-line bg-brand-soft" : "border-line bg-white hover:bg-surface"
    }`}
  >
    <span
      aria-hidden="true"
      className={`mt-0.5 grid h-[15px] w-[15px] shrink-0 place-items-center border ${square ? "rounded" : "rounded-full"} ${
        on ? "border-brand bg-brand text-white" : "border-[#A9B0C6] bg-white"
      }`}
    >
      {on && (square ? <Check className="h-[11px] w-[11px]" strokeWidth={3} /> : <i className="h-[5px] w-[5px] rounded-full bg-white" />)}
    </span>
    <span>
      <span className="block font-semibold text-ink">{title}</span>
      <span className="block text-muted">{hint}</span>
    </span>
  </button>
);

/** Creates a cluster, or edits `cluster` when one is given. */
export function ClusterFormDialog({ cluster, section, picker, isPending, onSubmit, onClose }) {
  const scopes = getClusterScopes(cluster);
  const [form, setForm] = useState({
    name: cluster?.name || "",
    description: cluster?.description || "",
    purpose: cluster ? cluster.purpose || "both" : section,
    auto: scopes.length > 0,
    scopes: scopes.length ? scopes : ["full_time"],
    since: cluster?.joined_on_or_after || today(),
    people: [],
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const toggle = (scope) => {
    const on = form.scopes.includes(scope);
    if (scope === "everyone") set({ scopes: on ? [] : ["everyone"] });
    else {
      const rest = form.scopes.filter((s) => s !== "everyone" && s !== scope);
      set({ scopes: on ? rest : [...rest, scope] });
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const joiners = form.auto && form.scopes.includes("new_joiners");
    const issue = !form.name.trim()
      ? "Cluster name is required."
      : form.auto && form.scopes.length === 0
        ? "Select at least one rule or switch to a manual roster."
        : joiners && !form.since
          ? "Select a joining date for new joiners."
          : "";
    if (issue) {
      toast.error(issue);
      return;
    }
    onSubmit({
      name: form.name.trim(),
      description: form.description.trim() || null,
      purpose: form.purpose,
      ...(form.auto ? {} : { dynamic_scope: "custom" }),
      dynamic_scopes: form.auto ? form.scopes : [],
      joined_on_or_after: joiners ? form.since : null,
      ...(!cluster && !form.auto && form.people.length ? { employee_ids: form.people } : {}),
    });
  };

  return (
    <Modal isOpen onClose={onClose} size="2xl" maxHeight="94vh">
      <DialogHeader icon={Users2} title={cluster ? "Edit cluster" : "New cluster"} subtitle="A group of people who get the same training or tests" onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="cluster-name" required>
              <input id="cluster-name" required className="input" placeholder="Pre-test for Walden" value={form.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Description" htmlFor="cluster-description">
              <input id="cluster-description" className="input" placeholder="What this group is for" value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
          </div>
          <Field label="Used for" hint={CLUSTER_PURPOSES.find((p) => p.value === form.purpose)?.hint}>
            <Segmented full accent label="Used for" items={CLUSTER_PURPOSES.map((p) => ({ key: p.value, label: p.label }))} value={form.purpose} onChange={(purpose) => set({ purpose })} />
          </Field>
          <Field label="Members">
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Members">
              <Option role="radio" on={!form.auto} title="Manual roster" hint="You choose the people" onClick={() => set({ auto: false })} />
              <Option role="radio" on={form.auto} title="Automatic" hint="Rules add people now and as they join" onClick={() => set({ auto: true })} />
            </div>
          </Field>
          {form.auto ? (
            <Field label="Rules" hint="Anyone who matches one of these rules is a member">
              <div className="grid gap-2 sm:grid-cols-2">
                {AUTO_CLUSTER_SCOPES.map((s) => (
                  <Option key={s.value} square role="checkbox" on={form.scopes.includes(s.value)} title={s.label} hint={s.hint} onClick={() => toggle(s.value)} />
                ))}
              </div>
              {form.scopes.includes("new_joiners") && (
                <Field label="Joined on or after" className="mt-2">
                  <DatePicker value={form.since} onChange={(e) => set({ since: e.target.value })} />
                </Field>
              )}
            </Field>
          ) : cluster ? (
            <p className="rounded-[10px] border border-line bg-surface p-3 text-[12.5px] text-muted">
              Use <b className="text-ink">Roster and schedules</b> on the cluster to add or remove people.
            </p>
          ) : (
            <MemberPicker data={picker.data} isLoading={picker.isLoading} selected={form.people} onChange={(people) => set({ people })} />
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Saving...">
            {cluster ? "Save cluster" : "Create cluster"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

const Heading = ({ children }) => <h4 className="text-[13px] font-semibold text-ink">{children}</h4>;

/** Active assignments and the people in a cluster. */
export function RosterDialog({ cluster, assignments, members, membersLoading, picker, addMutation, removeMutation, deactivateMutation, onExtend, onClose }) {
  const [adding, setAdding] = useState([]);
  const memberIds = useMemo(() => new Set(members.map((m) => m.employee_id)), [members]);
  const manual = !cluster.is_dynamic;

  return (
    <Modal isOpen onClose={onClose} size="4xl">
      <DialogHeader
        icon={UserCheck}
        title={cluster.name}
        badge={<ScopeBadges cluster={cluster} />}
        subtitle={manual ? "Add or remove people and change deadlines" : "People who match the rules are added for you"}
        onClose={onClose}
      />
      <Modal.Body className="space-y-5">
        <section className="space-y-2.5">
          <Heading>Active assessments</Heading>
          {assignments.length === 0 ? (
            <p className="text-[12.5px] text-muted">Nothing is assigned to this cluster yet</p>
          ) : (
            <div className="divide-y divide-line-faint rounded-xl border border-line">
              {assignments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]">
                  <div className="min-w-0 leading-[1.45]">
                    <p className="font-semibold text-ink">{a.assessment_title || `Assessment ${a.assessment_id}`}</p>
                    <p className="text-muted">
                      <b className="text-ink">{a.completed_count || 0}</b> of {a.total_enrolled || 0} took it, {a.passed_count || 0} passed.{" "}
                      {a.relative_due_days
                        ? `Due ${plural(a.relative_due_days, "day")} after joining`
                        : a.deadline
                          ? `Due ${deadlineDay(a.deadline)}`
                          : "No deadline"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {!a.relative_due_days && (
                      <Button variant="outline" size="sm" onClick={() => onExtend(a)}>
                        <Calendar className="h-[13px] w-[13px] text-brand" strokeWidth={2} aria-hidden="true" />
                        Extend deadline
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="!border-rose-200 !text-[#A3142D] hover:!bg-rose-50"
                      disabled={deactivateMutation.isPending}
                      onClick={() => deactivateMutation.mutate(a.id)}
                    >
                      <XCircle className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
                      Deactivate
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {manual && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Heading>Add people</Heading>
              <Button
                size="sm"
                disabled={adding.length === 0}
                isLoading={addMutation.isPending}
                loadingText="Adding..."
                onClick={() => addMutation.mutate({ clusterId: cluster.id, employeeIds: adding }, { onSuccess: () => setAdding([]) })}
              >
                Add {adding.length} to cluster
              </Button>
            </div>
            <MemberPicker data={picker.data} isLoading={picker.isLoading} selected={adding} onChange={setAdding} exclude={memberIds} />
          </section>
        )}

        <section className="space-y-2.5">
          <Heading>
            Members <span className="ml-1 font-normal text-muted">{members.length}</span>
          </Heading>
          {membersLoading ? (
            <div className="grid place-items-center py-8">
              <LoadingSpinner size="sm" text="Loading members..." />
            </div>
          ) : members.length === 0 ? (
            <p className="text-[12.5px] text-muted">Nobody is in this cluster yet</p>
          ) : (
            <div className="max-h-64 divide-y divide-line-faint overflow-y-auto rounded-xl border border-line">
              {members.map((m) => (
                <div key={m.employee_id} className="flex items-center gap-2.5 px-3.5 py-[7px] text-[12.5px]">
                  <UserAvatar src={m.avatar_url} name={m.name} size="sm" />
                  <div className="min-w-0 flex-1 leading-[1.35]">
                    <p className="truncate font-semibold text-ink" title={m.name}>
                      {formatDisplayName(m.name) || m.name}
                    </p>
                    <p className="truncate text-[11.5px] text-muted">{m.email}</p>
                  </div>
                  <span className="hidden text-[12px] text-muted sm:block">{m.designation || m.employee_type || "Employee"}</span>
                  {manual && (
                    <IconButton
                      icon={Trash2}
                      size="sm"
                      variant="reject"
                      label={`Remove ${m.name}`}
                      disabled={removeMutation.isPending}
                      onClick={() => removeMutation.mutate({ clusterId: cluster.id, employeeId: m.employee_id })}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          <X className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export function ExtendDialog({ assignment, isPending, onSubmit, onClose }) {
  const base = assignment.deadline && new Date(assignment.deadline) > new Date() ? new Date(assignment.deadline) : new Date();
  const [date, setDate] = useState(format(addDays(base, assignment.deadline ? 3 : 7), "yyyy-MM-dd"));
  const submit = (e) => {
    e.preventDefault();
    const deadline = date && endOfDay(date);
    if (!deadline) {
      toast.error("The deadline must be in the future");
      return;
    }
    onSubmit(deadline);
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={Clock} title="Extend deadline" subtitle={assignment.assessment_title} onClose={onClose} />
      <form onSubmit={submit}>
        <Modal.Body>
          <Field label="New deadline" icon={Calendar} hint="For the whole cluster. Anyone who already has a later date keeps it.">
            <DatePicker value={date} minDate={today()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Saving...">
            Save deadline
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
