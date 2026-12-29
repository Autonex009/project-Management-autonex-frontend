/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { addDays, format } from "date-fns";
import {
  AlertCircle, ArrowLeft, BookOpen, Calendar, ChevronRight, Clock, Edit2, GraduationCap, GripVertical, Layers,
  ListChecks, Plus, ShieldCheck, Target, Trash2, UserCheck, Users2,
} from "lucide-react";
import toast from "react-hot-toast";
import { onboardingApi } from "../../services/api";
import ModuleEditorDrawer from "../admin/ModuleEditorDrawer";
import { longDate } from "../leaves/leaveFormat";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import DatePicker from "../ui/DatePicker";
import DialogHeader from "../ui/DialogHeader";
import EmptyState from "../ui/EmptyState";
import Field from "../ui/Field";
import KpiCard, { KpiColumns, KpiGrid, KpiRows, KpiSquares, KpiTiles } from "../ui/KpiCard";
import Spinner from "../ui/LoadingSpinner";
import Modal from "../ui/Modal";
import Pagination from "../ui/Pagination";
import RowMenu from "../ui/RowMenu";
import SearchBar from "../ui/SearchBar";
import { toneOf } from "../ui/tones";
import { StackBar } from "./BoardCard";
import Select from "./Select";
import { plural } from "./trainingStyles";

const CATEGORIES = [
  { value: "New Joiner Onboarding", label: "New joiner onboarding", icon: GraduationCap },
  { value: "Specialized Role", label: "Specialized role", icon: Target },
  { value: "General Training", label: "General training", icon: BookOpen },
  { value: "Leadership & QA", label: "Leadership and QA", icon: ShieldCheck },
];

const STATUS_OPTIONS = [
  { value: "Published", label: "Published", dot: "bg-emerald-500", hint: "Visible to learners" },
  { value: "Draft", label: "Draft", dot: "bg-amber-500", hint: "Admins only" },
];

const COURSE_TONES = ["brand", "blue", "violet", "green", "amber"];
const PAGE_SIZE = 9;
const NEW_COURSE = { title: "", description: "", category: "New Joiner Onboarding", status: "Published" };

const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) || { label: value || "", icon: BookOpen };
const isPublished = (status) => (status || "").toLowerCase() === "published";
const contains = (query, ...texts) => texts.some((t) => String(t || "").toLowerCase().includes(query.trim().toLowerCase()));

const Count = ({ icon: Icon, tone, value, label }) => (
  <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2">
    <Icon className={`h-4 w-4 shrink-0 ${toneOf(tone).text}`} strokeWidth={2} aria-hidden="true" />
    <div className="leading-[1.25]">
      <strong className="block text-[16.8px] font-bold text-ink">{value}</strong>
      <span className="text-[12px] text-muted">{label}</span>
    </div>
  </div>
);

function CourseCard({ course, onOpen, onAssign }) {
  const { icon: Icon, label } = categoryOf(course.category);
  const tone = toneOf(course.tone);
  const assigned = course.assignedClusters?.length || 0;
  return (
    <article className="relative flex animate-rise flex-col overflow-hidden rounded-2xl border border-line bg-white">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: tone.hex }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-5">
        <div className="flex items-center gap-[11px]">
          <span className={`grid h-[41px] w-[41px] shrink-0 place-items-center rounded-[10px] border ${tone.soft}`} aria-hidden="true">
            <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1 leading-[1.35]">
            <h3 className="truncate text-[14.4px] font-semibold tracking-[-0.01em] text-ink" title={course.title}>
              {course.title}
            </h3>
            <p className="text-[12px] text-muted">{label}</p>
          </div>
          <RowMenu
            label={`Actions for ${course.title}`}
            items={[
              { label: "Open curriculum", icon: BookOpen, onClick: onOpen },
              { label: "Assign to cluster", icon: Users2, onClick: onAssign },
            ]}
          />
        </div>
        <p className="line-clamp-2 min-h-[37px] text-[12px] leading-[1.55] text-muted" title={course.description}>
          {course.description}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Count icon={Layers} tone={course.tone} value={course.modules} label={course.modules === 1 ? "module" : "modules"} />
          <Count icon={ListChecks} tone={course.tone} value={course.sections} label={course.sections === 1 ? "section" : "sections"} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {assigned > 0 ? (
            <Badge tone="green" icon={Users2} title={course.assignedClusters.join(", ")}>
              {plural(assigned, "cluster")} assigned
            </Badge>
          ) : (
            <button type="button" onClick={onAssign} title="Assign to cluster" className="cursor-pointer rounded-full">
              <Badge tone="amber" icon={Clock}>
                Not assigned
              </Badge>
            </button>
          )}
          {course.isPrimaryOnboarding && <Badge tone="brand">Onboarding default</Badge>}
          {!isPublished(course.status) && <Badge>Draft</Badge>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-4 py-[10px]">
        <span className="flex items-center gap-[7px] text-[12px] text-muted">
          <Calendar className="h-[13px] w-[13px] text-brand" strokeWidth={2} aria-hidden="true" />
          {course.createdAt ? `Created ${longDate(course.createdAt)}` : ""}
        </span>
        <Button onClick={onOpen} className="!min-h-8 !px-3 !text-[12px]">
          Open course
          <ChevronRight className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
}

function CourseKpis({ courses, status, assigned, onFilter, onOpen }) {
  const active = courses.filter((c) => isPublished(c.status)).length;
  const withCluster = courses.filter((c) => c.assignedClusters?.length > 0).length;
  const waiting = courses.filter((c) => !c.assignedClusters?.length);
  const defaults = courses.filter((c) => c.isPrimaryOnboarding).length;
  const sum = (key) => courses.reduce((n, c) => n + c[key], 0);
  const most = (key) => courses.reduce((top, c) => (!top || c[key] > top[key] ? c : top), null);
  const topModules = most("modules");
  const topSections = most("sections");
  const shown = courses.slice(0, 3);

  return (
    <KpiGrid>
      <KpiCard
        icon={BookOpen}
        title="Courses"
        value={courses.length}
        unit={courses.length === 1 ? "course" : "courses"}
        sub="in the library"
        onClick={() => onFilter({})}
        visual={
          <KpiRows
            rows={[
              { label: "Active", value: active, tone: "green", active: status === "active", onClick: () => onFilter({ status: status === "active" ? "" : "active" }) },
              { label: "Draft", value: courses.length - active, tone: "amber", active: status === "draft", onClick: () => onFilter({ status: status === "draft" ? "" : "draft" }) },
            ]}
          />
        }
        footer={
          <span>
            <b className="text-ink">{defaults}</b> {defaults === 1 ? "is" : "are"} the onboarding default
          </span>
        }
      />
      <KpiCard
        icon={Layers}
        tone="blue"
        title="Modules"
        value={sum("modules")}
        unit="modules"
        sub="in all courses"
        onClick={topModules ? () => onOpen(topModules.id) : undefined}
        titleHint={topModules ? `Open ${topModules.title}` : undefined}
        visual={
          <KpiColumns
            width={48}
            height={38}
            items={shown.map((c) => ({ label: c.short, value: c.modules, color: toneOf(c.tone).hex, caption: c.short }))}
          />
        }
        footer={
          topModules ? (
            <span>
              {topModules.short} has <b className="text-ink">{topModules.modules}</b>, the most
            </span>
          ) : (
            "No courses yet"
          )
        }
      />
      <KpiCard
        icon={ListChecks}
        tone="violet"
        title="Sections"
        value={sum("sections")}
        unit="sections"
        sub="in all courses"
        onClick={topSections ? () => onOpen(topSections.id) : undefined}
        titleHint={topSections ? `Open ${topSections.title}` : undefined}
        visual={<KpiSquares groups={courses.map((c) => ({ count: c.sections, tone: c.tone }))} label={`${sum("sections")} sections`} />}
        footer={shown.map((c) => (
          <span key={c.id} className="flex items-center gap-[5px]">
            <i className="h-[7px] w-[7px] rounded-[2px]" style={{ background: toneOf(c.tone).hex }} />
            {c.short} {c.sections}
          </span>
        ))}
      />
      <KpiCard
        icon={Users2}
        tone="green"
        title="Assigned"
        value={withCluster}
        unit={`of ${courses.length}`}
        sub="have a cluster"
        onClick={() => onFilter({ assigned: assigned === "yes" ? "" : "yes" })}
        visual={
          <KpiTiles
            minWidth={79}
            tiles={[
              { icon: UserCheck, value: withCluster, label: "Assigned", tone: "green", active: assigned === "yes", onClick: () => onFilter({ assigned: assigned === "yes" ? "" : "yes" }) },
              { icon: Clock, value: waiting.length, label: "Waiting", tone: "amber", active: assigned === "no", onClick: () => onFilter({ assigned: assigned === "no" ? "" : "no" }) },
            ]}
          />
        }
        footer={
          waiting.length === 0
            ? "Every course has a cluster"
            : waiting.length === 1
              ? `${waiting[0].short} course still needs one`
              : `${waiting.length} courses still need one`
        }
      />
    </KpiGrid>
  );
}

/** One course: its modules in order, which open in the editor. */
function Curriculum({ course, modules, loading, onBack, onAssign, onOpenModule, onDelete, onReorder }) {
  const [query, setQuery] = useState("");
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState(null);
  const searching = query.trim().length > 0;
  const shown = modules.filter((m) => contains(query, m.title, m.description));
  const live = modules.filter((m) => isPublished(m.status)).length;
  const stopDrag = () => {
    setDragged(null);
    setOver(null);
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-brand-dark hover:underline">
        <ArrowLeft className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        All courses
      </button>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-[15px]">
          <span className={`grid h-[41px] w-[41px] shrink-0 place-items-center rounded-[10px] border ${toneOf(course?.tone || "brand").soft}`} aria-hidden="true">
            <GraduationCap className="h-[18px] w-[18px]" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-[1_1_300px] leading-[1.45]">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15.2px] font-semibold tracking-[-0.02em] text-ink">{course?.title || "Onboarding Training Module"}</h2>
              {course && !isPublished(course.status) && <Badge>Draft</Badge>}
            </div>
            <p className="text-[12px] text-muted">Open a module to edit its lessons, documents and quizzes. Drag to change the order.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button variant="outline" onClick={() => onAssign({ id: course?.id || "onboarding", title: course?.title || "Onboarding Training Module" })}>
              <Users2 className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
              Assign to cluster
            </Button>
            <Button onClick={() => onOpenModule("new")}>
              <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Add module
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-3">
          <SearchBar placeholder="Search modules..." value={query} onChange={setQuery} size="lg" width="w-64 max-w-full" clearable />
          {!loading && modules.length > 0 && (
            <div className="w-64 max-w-full space-y-1.5 text-[12px] text-muted">
              <p className="flex justify-between">
                <span>
                  <b className="text-ink">{live}</b> of {modules.length} published
                </span>
                <span>{live === modules.length ? "All live" : plural(modules.length - live, "draft")}</span>
              </p>
              <StackBar
                className="h-2"
                parts={[
                  { label: "Published", value: live, tone: "green" },
                  { label: "Draft", value: modules.length - live, tone: "amber" },
                ]}
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid place-items-center py-14">
            <Spinner size="md" color="indigo" text="Loading modules" />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={searching ? "No modules match" : "No modules yet"}
            description={searching ? "Try a different search" : "Add the first module to this course"}
            action={
              searching ? (
                <Button variant="outline" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={() => onOpenModule("new")}>Add module</Button>
              )
            }
          />
        ) : (
          <ol className="divide-y divide-line-faint">
            {shown.map((m, i) => {
              const sections = m.sections?.length || 0;
              const openModule = () => onOpenModule(m.id);
              return (
                <li
                  key={m.id}
                  draggable={!searching}
                  onDragStart={(e) => {
                    setDragged(i);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (over !== i) setOver(i);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragged !== null && dragged !== i) onReorder(dragged, i);
                    stopDrag();
                  }}
                  onDragEnd={stopDrag}
                  onClick={openModule}
                  className={`flex cursor-pointer items-center gap-3 px-5 py-2.5 transition-colors ${
                    over === i && dragged !== null && dragged !== i ? "bg-brand-soft shadow-[inset_0_2px_0_#3442D9]" : "hover:bg-surface"
                  } ${dragged === i ? "opacity-40" : ""}`}
                >
                  {!searching && (
                    <span className="shrink-0 cursor-grab text-faint active:cursor-grabbing" title="Drag to reorder" onClick={(e) => e.stopPropagation()}>
                      <GripVertical className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                  )}
                  <span className="grid h-[28px] w-[28px] shrink-0 place-items-center rounded-lg bg-brand-soft text-[12px] font-bold text-brand-dark">
                    {modules.indexOf(m) + 1}
                  </span>
                  <div className="min-w-0 flex-1 leading-[1.4]">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openModule();
                        }}
                        className="cursor-pointer truncate text-left text-[13px] font-semibold text-ink hover:text-brand-dark"
                      >
                        {m.title}
                      </button>
                      {!isPublished(m.status) && <Badge size="sm">Draft</Badge>}
                    </div>
                    <p className="truncate text-[12px] text-muted">{m.description || "No description"}</p>
                  </div>
                  <span className="hidden shrink-0 sm:block">
                    {sections ? (
                      <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
                        <ListChecks className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                        {plural(sections, "section")}
                      </span>
                    ) : (
                      <Badge tone="amber" icon={Clock}>
                        No sections
                      </Badge>
                    )}
                  </span>
                  <span className="shrink-0" onClick={(e) => e.stopPropagation()}>
                    <RowMenu
                      label={`Actions for ${m.title}`}
                      items={[
                        { label: "Edit module", icon: Edit2, onClick: openModule },
                        { label: "Assign to cluster", icon: Users2, onClick: () => onAssign({ id: m.id, title: m.title }) },
                        { label: "Delete module", icon: Trash2, danger: true, onClick: () => onDelete({ id: m.id, title: m.title }) },
                      ]}
                    />
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}

function NewCourseDialog({ onCreate, onClose }) {
  const [form, setForm] = useState(NEW_COURSE);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Give the module a title");
      return;
    }
    onCreate(form);
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={BookOpen} title="New module" subtitle="A course for your team" onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Title" htmlFor="course-title" required>
            <input id="course-title" className="input" placeholder="Annotator advanced certification" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(category) => set({ category })} options={CATEGORIES.map(({ value, label }) => ({ value, label }))} ariaLabel="Category" className="w-full" />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(status) => set({ status })} options={STATUS_OPTIONS} ariaLabel="Status" className="w-full" align="right" />
            </Field>
          </div>
          <Field label="Description" htmlFor="course-description">
            <textarea id="course-description" rows={3} className="input" placeholder="What it covers and who takes it" value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Create module</Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

function AssignCourseDialog({ item, clusters, onAssign, onClose }) {
  const [clusterId, setClusterId] = useState("");
  const [due, setDue] = useState(format(addDays(new Date(), 7), "yyyy-MM-dd"));
  const submit = (e) => {
    e.preventDefault();
    const cluster = clusters.find((c) => String(c.id) === clusterId);
    if (!cluster) {
      toast.error("Choose a cluster to assign this to");
      return;
    }
    onAssign(cluster, due);
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={Users2} title="Assign to cluster" subtitle={item.title} onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Cluster">
            <Select
              value={clusterId}
              onChange={setClusterId}
              placeholder={clusters.length ? "Choose a cluster" : "No training clusters yet"}
              ariaLabel="Cluster"
              className="w-full"
              options={clusters.map((c) => ({ value: String(c.id), label: c.name, hint: plural(c.member_count || 0, "member") }))}
            />
          </Field>
          <Field label="Due date" hint="Courses are sample data for now, so this is not saved after you leave the page">
            <DatePicker value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Assign</Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

export default function TrainingCoursesTab({ clusters, courses, onChangeCourses, onOpenAssessment }) {
  // ?course=<id> opens a course, ?module=new|<id> opens the module editor
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = searchParams.get("course");
  const moduleId = searchParams.get("module");
  const setParam = (key, value) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const [modules, setModules] = useState([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState({});
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadModules = async () => {
    try {
      setLoadingModules(true);
      const data = await onboardingApi.getModules(true); // include drafts
      setModules(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch onboarding modules:", err);
    } finally {
      setLoadingModules(false);
    }
  };
  useEffect(() => {
    loadModules();
  }, []);

  const deleteModule = async () => {
    const { id } = deleting;
    try {
      await onboardingApi.deleteModule(id);
      setModules((prev) => prev.filter((m) => m.id !== id));
      toast.success("Module deleted");
    } catch (err) {
      console.error("Failed to delete module:", err);
      toast.error("Couldn't delete the module");
    } finally {
      setDeleting(null);
    }
  };

  const reorder = (from, to) => {
    const previous = modules;
    const next = [...modules];
    next.splice(to, 0, ...next.splice(from, 1));
    setModules(next);
    onboardingApi.reorderModules(next.map((m) => m.id)).catch((err) => {
      console.error("Failed to reorder modules:", err);
      toast.error("Couldn't save the new order");
      setModules(previous);
    });
  };

  const createCourse = (form) => {
    const title = form.title.trim();
    onChangeCourses([
      {
        ...form,
        id: `course-${Date.now()}`,
        title,
        description: form.description.trim(),
        isPrimaryOnboarding: false,
        modulesCount: 0,
        sectionsCount: 0,
        assignedClusters: [],
        createdAt: format(new Date(), "yyyy-MM-dd"),
      },
      ...courses,
    ]);
    setCreating(false);
    setPage(1);
    toast.success(`Created "${title}"`);
  };

  const assignTo = (cluster, due) => {
    onChangeCourses(
      courses.map((c) =>
        c.id === assigning.id && !c.assignedClusters?.includes(cluster.name)
          ? { ...c, assignedClusters: [...(c.assignedClusters || []), cluster.name] }
          : c,
      ),
    );
    toast.success(`Assigned to ${cluster.name}, due ${longDate(due)}`);
    setAssigning(null);
  };

  // The onboarding course is the live one: its counts come from the server.
  const list = courses.map((c, i) => ({
    ...c,
    tone: COURSE_TONES[i % COURSE_TONES.length],
    short: c.shortName || c.title.split(" ")[0],
    modules: c.isPrimaryOnboarding ? modules.length : c.modulesCount || 0,
    sections: c.isPrimaryOnboarding ? modules.reduce((n, m) => n + (m.sections?.length || 0), 0) : c.sectionsCount || 0,
  }));
  const shown = list.filter(
    (c) =>
      contains(query, c.title, c.description, c.category) &&
      (!filter.status || (filter.status === "active") === isPublished(c.status)) &&
      (!filter.assigned || (filter.assigned === "yes") === c.assignedClusters?.length > 0),
  );
  const narrowed = !!(query.trim() || filter.status || filter.assigned);
  const current = Math.min(page, Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const showAll = () => {
    setQuery("");
    setFilter({});
  };

  return (
    <>
      {courseId ? (
        <Curriculum
          course={list.find((c) => c.id === courseId)}
          modules={modules}
          loading={loadingModules}
          onBack={() => setParam("course", null)}
          onAssign={setAssigning}
          onOpenModule={(id) => setParam("module", String(id))}
          onDelete={setDeleting}
          onReorder={reorder}
        />
      ) : (
        <div className="space-y-4">
          <CourseKpis
            courses={list}
            status={filter.status}
            assigned={filter.assigned}
            onFilter={(next) => {
              setFilter(next);
              setPage(1);
            }}
            onOpen={(id) => setParam("course", id)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchBar
                placeholder="Search courses..."
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                size="lg"
                width="w-64 max-w-full"
              />
              <Button size="lg" onClick={() => setCreating(true)}>
                <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                New module
              </Button>
            </div>
            <Button variant="outline" size="lg" className="!text-[12.8px]" onClick={onOpenAssessment}>
              <ShieldCheck className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
              Open Assessment
            </Button>
          </div>

          <p className="flex items-center gap-2 rounded-xl border border-[#EBC06A] bg-[#FFF8E8] px-[15px] py-2 text-[12.5px] text-ink">
            <AlertCircle className="h-[14px] w-[14px] shrink-0 text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
            <span>
              <b className="font-bold">Sample data for now.</b> Courses and trainee progress are still being connected. Clusters and Assessment are live.
            </span>
          </p>

          {shown.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={narrowed ? "No courses match" : "No courses yet"}
              description={narrowed ? "Clear the search to see every course" : "Create one to start a curriculum"}
              action={
                narrowed ? (
                  <Button variant="outline" onClick={showAll}>
                    Show all courses
                  </Button>
                ) : (
                  <Button onClick={() => setCreating(true)}>New module</Button>
                )
              }
              className="rounded-2xl border border-line bg-white"
            />
          ) : (
            <>
              <div className="grid gap-[11px] md:grid-cols-2 xl:grid-cols-3">
                {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((c) => (
                  <CourseCard
                    key={c.id}
                    course={c}
                    onOpen={() => setParam("course", c.id)}
                    onAssign={() => setAssigning({ id: c.id, title: c.title })}
                  />
                ))}
              </div>
              <Pagination page={current} pageSize={PAGE_SIZE} total={shown.length} onChange={setPage} className="border-t border-line" />
            </>
          )}
        </div>
      )}

      {creating && <NewCourseDialog onCreate={createCourse} onClose={() => setCreating(false)} />}
      {assigning && <AssignCourseDialog item={assigning} clusters={clusters} onAssign={assignTo} onClose={() => setAssigning(null)} />}
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={deleteModule}
        title="Delete module"
        message={`"${deleting?.title}" and its video sections and quiz data will be removed for good.`}
        confirmText="Delete"
      />
      {moduleId && (
        <ModuleEditorDrawer
          key={moduleId}
          moduleId={moduleId === "new" ? null : moduleId}
          onClose={() => setParam("module", null)}
          onSaved={loadModules}
        />
      )}
    </>
  );
}
