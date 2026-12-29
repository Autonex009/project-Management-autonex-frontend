/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Download, FileText, FolderKanban, Plus, PenSquare, Trash2, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";
import { guidelineApi, projectApi, subProjectApi } from "../../services/api";
import usePageStateStore from "../../store/usePageStateStore";
import { usePageScroll } from "../../hooks/usePageScroll";
import { longDate } from "../../components/leaves/leaveFormat";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import ChoiceMenu from "../../components/ui/ChoiceMenu";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Dropdown from "../../components/ui/Dropdown";
import DynamicTooltip from "../../components/ui/DynamicTooltip";
import Field from "../../components/ui/Field";
import IconButton from "../../components/ui/IconButton";
import IconTile from "../../components/ui/IconTile";
import Modal from "../../components/ui/Modal";
import SearchBar from "../../components/ui/SearchBar";
import Table from "../../components/ui/Table";
import { getPmEmployeeId, getPmSubProjects, getPmVisibleOrgs } from "../../utils/pmScope";

const PAGE_KEY = "guidelines";
const PAGE_SIZE = 12;
const EMPTY_FORM = { title: "", main_project_id: "", sub_project_id: "" };
const None = () => <span className="text-faint">Not set</span>;

/** Adds a guideline file, or renames an existing guideline. */
const GuidelineDialog = ({ guideline, orgs, projects, projectsLoading, isPending, onSubmit, onClose }) => {
  const [form, setForm] = useState({ ...EMPTY_FORM, title: guideline?.title || "" });
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const picker = useRef(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const orgProjects = form.main_project_id
    ? projects.filter((p) => String(p.main_project_id) === String(form.main_project_id))
    : projects;

  const submit = (e) => {
    e.preventDefault();
    if (!guideline && !file) {
      toast.error("Please upload a guideline file");
      return;
    }
    onSubmit({ ...form, title: form.title.trim() }, file);
  };

  return (
    <Modal isOpen onClose={onClose} size="lg">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-2.5">
          <IconTile icon={guideline ? PenSquare : FileText} />
          <div className="min-w-0">
            <h3>{guideline ? "Edit guideline" : "Add guideline"}</h3>
            <p className="truncate text-[12px] text-muted">
              {guideline
                ? [guideline.organization_name || "General", guideline.project_name].filter(Boolean).join(", ")
                : "Upload a document for a project"}
            </p>
          </div>
        </div>
      </Modal.Header>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Title" htmlFor="guideline-title" required={!!guideline} hint={guideline ? undefined : "Leave it empty to use the file name"}>
            <input
              id="guideline-title"
              className="input"
              value={form.title}
              onChange={(e) => set({ title: e.target.value })}
              required={!!guideline}
            />
          </Field>
          {!guideline && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Organization">
                  <Dropdown
                    options={[{ value: "", label: "None (general)" }, ...orgs.map((o) => ({ value: String(o.id), label: o.name }))]}
                    value={form.main_project_id}
                    onChange={(main_project_id) => set({ main_project_id, sub_project_id: "" })}
                    placeholder="None (general)"
                    searchable
                  />
                </Field>
                <Field label="Project">
                  <Dropdown
                    options={[{ value: "", label: "All projects" }, ...orgProjects.map((p) => ({ value: String(p.id), label: p.name }))]}
                    value={form.sub_project_id}
                    onChange={(sub_project_id) => set({ sub_project_id })}
                    placeholder={projectsLoading ? "Loading..." : "All projects"}
                    searchable
                  />
                </Field>
              </div>
              <Field label="Guideline file" required>
                <input
                  ref={picker}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setFile(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => picker.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files?.[0]) setFile(e.dataTransfer.files[0]);
                  }}
                  className={`flex w-full cursor-pointer flex-col items-center gap-1 rounded-[10px] border border-dashed px-4 py-6 text-center transition-colors ${
                    isDragging ? "border-brand bg-brand-soft" : "border-brand-line bg-surface hover:bg-brand-soft"
                  }`}
                >
                  <UploadCloud className="mb-1 h-6 w-6 text-brand" strokeWidth={2} aria-hidden="true" />
                  <span className="text-[13px] font-semibold text-ink">Drop a file here or click to choose one</span>
                  <span className="text-[11.5px] text-muted">People on the project will see it under Guidelines</span>
                </button>
                {file && (
                  <div className="flex items-center gap-2.5 rounded-[10px] border border-line px-3 py-2">
                    <IconTile icon={FileText} tone="blue" soft />
                    <div className="min-w-0 flex-1 leading-[1.35]">
                      <p className="truncate text-[12.5px] font-semibold text-ink">{file.name}</p>
                      <p className="text-[11.5px] text-muted">{Math.max(1, Math.round(file.size / 1024)).toLocaleString("en-US")} KB</p>
                    </div>
                    <IconButton icon={Trash2} size="md" variant="reject" label="Remove the file" onClick={() => setFile(null)} />
                  </div>
                )}
              </Field>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText={guideline ? "Saving..." : "Uploading..."}>
            {guideline ? "Save changes" : "Upload"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

const GuidelinesPage = () => {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const role = localStorage.getItem("role") || "employee";
  const isPm = role === "pm";
  const canEdit = isPm || role === "admin";
  const pmEmployeeId = getPmEmployeeId(user);

  // ── View state, kept between visits ──────────────────────────────────────
  const setPageState = usePageStateStore((s) => s.setPageState);
  const getPageState = usePageStateStore((s) => s.getPageState);
  const [view, setView] = useState({ filterProject: "", searchQuery: "", page: 1 });
  const [settledSearch, setSettledSearch] = useState("");
  const [ready, setReady] = useState(false);
  // A new search or organization starts again from page 1.
  const changeView = (patch) => setView((v) => ({ ...v, page: 1, ...patch }));

  useEffect(() => {
    const restore = () => {
      const { filterProject = "", searchQuery = "", page = 1 } = getPageState(PAGE_KEY);
      setView({ filterProject, searchQuery, page });
      setSettledSearch(searchQuery);
      setReady(true);
    };
    if (usePageStateStore.persist.hasHydrated()) {
      restore();
      return undefined;
    }
    return usePageStateStore.persist.onFinishHydration(restore);
  }, [getPageState]);

  useEffect(() => {
    if (ready) setPageState(PAGE_KEY, view);
  }, [ready, view, setPageState]);

  useEffect(() => {
    const timer = setTimeout(() => setSettledSearch(view.searchQuery), 300);
    return () => clearTimeout(timer);
  }, [view.searchQuery]);

  usePageScroll(PAGE_KEY);

  const [editing, setEditing] = useState(null); // a guideline, or "new"
  const [deleteTarget, setDeleteTarget] = useState(null);

  // ── Data ─────────────────────────────────────────────────────────────────
  const { data, isLoading, isPlaceholderData } = useQuery({
    queryKey: ["guidelines-page", view.page, view.filterProject, settledSearch, role, user.id],
    queryFn: () =>
      guidelineApi.getPage({
        page: view.page,
        pageSize: PAGE_SIZE,
        search: settledSearch.trim(),
        mainProjectId: view.filterProject,
        uploadedBy: isPm && user.id ? user.id : "",
      }),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
  const totalItems = data?.total_items || 0;

  // Deleting the last row of the last page leaves it empty: step back.
  const lastPage = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  useEffect(() => {
    if (data && !isPlaceholderData && view.page > lastPage) setView((v) => ({ ...v, page: lastPage }));
  }, [data, isPlaceholderData, view.page, lastPage]);

  const { data: mainProjects = [] } = useQuery({ queryKey: ["main-projects"], queryFn: () => projectApi.getAll() });
  // Only the "Add guideline" form lists projects.
  const { data: subProjects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ["sub-projects"],
    queryFn: subProjectApi.getAll,
    enabled: editing === "new" && canEdit,
  });
  const orgs = isPm ? getPmVisibleOrgs(mainProjects, subProjects, pmEmployeeId) : mainProjects;
  const projects = isPm ? getPmSubProjects(subProjects, mainProjects, pmEmployeeId, []) : subProjects;

  // ── Changes ──────────────────────────────────────────────────────────────
  const saved = (message, close) => () => {
    queryClient.invalidateQueries({ queryKey: ["guidelines-page"] });
    toast.success(message);
    close(null);
  };
  const createMutation = useMutation({
    mutationFn: guidelineApi.upload,
    onSuccess: saved("Guideline added", setEditing),
    onError: () => toast.error("Failed to add the guideline"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, title }) => guidelineApi.update(id, { title }),
    onSuccess: saved("Guideline updated", setEditing),
    onError: () => toast.error("Failed to update the guideline"),
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => guidelineApi.delete(id),
    onSuccess: saved("Guideline deleted", setDeleteTarget),
    onError: () => toast.error("Failed to delete the guideline"),
  });

  const submit = (form, file) => {
    if (editing !== "new") {
      updateMutation.mutate({ id: editing.id, title: form.title });
      return;
    }
    const payload = new FormData();
    payload.append("file", file);
    Object.entries(form).forEach(([key, value]) => value && payload.append(key, value));
    if (user.id) payload.append("uploaded_by", String(user.id));
    createMutation.mutate(payload);
  };

  const columns = [
    {
      key: "title",
      label: "Guideline",
      width: "w-[31%]",
      render: (title) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-[35px] w-[35px] shrink-0 place-items-center rounded-[8px] border border-blue-200 bg-blue-50 text-[#1558A8]"
          >
            <FileText className="h-[15px] w-[15px]" strokeWidth={2} />
          </span>
          <DynamicTooltip text={title} className="block min-w-0 text-[12.8px] font-semibold" />
        </div>
      ),
    },
    {
      key: "organization_name",
      label: "Organization",
      width: "w-[14%]",
      render: (name) =>
        name ? (
          <Badge tone="brand" title={name} className="!px-2.5 !py-0.5 !text-[12px]">
            <span className="truncate">{name}</span>
          </Badge>
        ) : (
          <None />
        ),
    },
    {
      key: "project_name",
      label: "Project",
      width: "w-[29%]",
      render: (name) =>
        name ? (
          <div className="flex min-w-0 items-center gap-[7px]">
            <FolderKanban className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
            <DynamicTooltip text={name} className="block min-w-0" />
          </div>
        ) : (
          <None />
        ),
    },
    { key: "created_at", label: "Created", width: "w-[12%]", render: (value) => longDate(value) || <None /> },
    {
      key: "_actions",
      label: "Actions",
      width: "w-[14%]",
      render: (_, g) => (
        <div className="flex gap-1.5">
          <IconButton
            icon={Download}
            size="md"
            variant="approve"
            label={g.file_url ? `Download ${g.title}` : "No file to download"}
            title={g.file_url ? `Download ${g.file_name || "the file"}` : "No file to download"}
            disabled={!g.file_url}
            onClick={() => {
              const link = Object.assign(document.createElement("a"), { href: g.file_url, target: "_blank", rel: "noreferrer", download: "" });
              link.click();
            }}
          />
          {canEdit && (
            <>
              <IconButton icon={PenSquare} size="md" variant="brand" label={`Edit ${g.title}`} title="Edit" onClick={() => setEditing(g)} />
              <IconButton icon={Trash2} size="md" variant="reject" label={`Delete ${g.title}`} title="Delete" onClick={() => setDeleteTarget(g)} />
            </>
          )}
        </div>
      ),
    },
  ];

  const filtered = settledSearch.trim() || view.filterProject;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Project guidelines</h1>
      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar
          size="lg"
          width="w-64 max-w-full"
          clearable
          value={view.searchQuery}
          onChange={(searchQuery) => changeView({ searchQuery })}
          placeholder="Search guidelines..."
        />
        {canEdit && (
          <Button size="lg" onClick={() => setEditing("new")}>
            <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            Add Guideline
          </Button>
        )}
        <div className="sm:ml-auto">
          <ChoiceMenu
            icon={Building2}
            name="Organization"
            options={[{ value: "", label: "All organizations" }, ...orgs.map((o) => ({ value: String(o.id), label: o.name }))]}
            value={view.filterProject}
            active={!!view.filterProject}
            onChange={(filterProject) => changeView({ filterProject })}
            buttonClassName="min-w-[190px]"
          />
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[50px]"
        minWidth={992}
        className="overflow-hidden"
        columns={columns}
        data={data?.items || []}
        loading={!ready || isLoading || isPlaceholderData}
        skeletonRows={PAGE_SIZE}
        currentPage={view.page}
        pageSize={PAGE_SIZE}
        totalItems={totalItems}
        onPageChange={(page) => setView((v) => ({ ...v, page }))}
        emptyState={{
          title: "No guidelines found",
          description: filtered ? "Try a different search or organization." : "Documents you add will appear here.",
        }}
      />

      {editing && canEdit && (
        <GuidelineDialog
          guideline={editing === "new" ? null : editing}
          orgs={orgs}
          projects={projects}
          projectsLoading={projectsLoading}
          isPending={createMutation.isPending || updateMutation.isPending}
          onSubmit={submit}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        isPending={deleteMutation.isPending}
        variant="danger"
        title="Delete guideline"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmText="Delete"
      />
    </div>
  );
};

export default GuidelinesPage;
