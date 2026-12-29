/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { DEVELOPER_TYPE_KEY, PROJECT_TYPE_CATEGORIES } from "../../utils/projectConstants";
import { formatDisplayName } from "../../utils/displayName";
import { isTeamLeadDesignation } from "../../utils/roleAccess";
import { Glyph, Pill, RowTile } from "../employee/dashParts";
import DatePicker from "../ui/DatePicker";
import Dropdown from "../ui/Dropdown";
import Modal from "../ui/Modal";
import { AddPicker, Chip, Choice, Counter, Face, Field, FIELD, FIELD_WRAP, FixedCount, PeopleGrid, PlusSign, Section, shareColumns, TimeBox } from "./ProjectFormParts";

const BLUE = { colour: "#3442D9", soft: "#F3F5FF" };
const GREEN = { colour: "#0B7D62", soft: "#DFF4EB" };
const AMBER = { colour: "#B86400", soft: "#FFF3DB" };
const RED = { colour: "#D12F49", soft: "#FCE8EB" };
const GREY = { colour: "#5D657F", soft: "#F1F2F6" };

const STAGES = [
  { value: "poc", label: "POC", icon: "bulb", colour: "#1F6FC0", soft: "#E4F0FD" },
  { value: "active", label: "In progress", icon: "play", ...BLUE },
  { value: "on-hold", label: "On hold", icon: "clock", ...AMBER },
  { value: "completed", label: "Completed", icon: "checkCircle", ...GREEN },
  { value: "cancelled", label: "Cancelled", icon: "x", ...GREY },
];
const SENTIMENTS = [
  { value: "", label: "Not set", mouth: "M17 31H31", ...GREY },
  { value: "GOOD", label: "Good", mouth: "M15 28c4 6 14 6 18 0", ...GREEN },
  { value: "AVG", label: "Average", mouth: "M16 31H32", ...AMBER },
  { value: "Poor", label: "Poor", mouth: "M16 34c4-5 12-5 16 0", ...RED },
];
const PRIORITIES = [
  { value: "P0", colour: "#B01732", soft: "#FCE8EB" },
  { value: "P1", colour: "#9A4A00", soft: "#FFEFDC" },
  { value: "P2", colour: "#1558A8", soft: "#E4F0FD" },
  { value: "P3", colour: "#6D3FC9", soft: "#F1EBFE" },
];
const PRIORITY_RULE = "From annotators, reviewers and leads: 5 or more people is P0, 1 to 4 is P1, only leads is P2, nobody is P3.";

const TYPE_LOOK = {
  Training: { label: "Training", icon: "cap", tone: "amber" },
  "Data Modalities": { label: "Data modalities", icon: "layers", tone: "brand" },
  "Annotation Types (By Data)": { label: "Annotation types", icon: "edit", tone: "green" },
  "Object Segmentation Types": { label: "Object segmentation", icon: "target", tone: "violet" },
  Development: { label: "Development", icon: "bolt", tone: "blue" },
};

const minutes = (hours) => (hours ? String(parseFloat((hours * 60).toFixed(1))) : "");
const text = (value) => (value === null || value === undefined ? "" : String(value));
const ownFields = (p) => ({
  name: text(p?.name),
  start_date: text(p?.start_date).split("T")[0],
  encord_project_hash: text(p?.encord_project_hash),
  estimated_time_per_task: minutes(p?.estimated_time_per_task),
  review_time_per_task: minutes(p?.review_time_per_task),
  gearing_ratio: text(p?.gearing_ratio),
  annotators_total: text(p?.annotators_total),
  others_count: text(p?.others_count),
  developers_count: text(p?.developers_count),
});
const same = (a, b) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");
const fileKey = (f) => `${f.name}-${f.size}-${f.lastModified}`;

/**
 * Create, edit or copy a project. The page owns the saved values and `onSubmit`, which reads
 * the named inputs from the form, so all three tabs stay in the page while hidden.
 *
 * mode: "edit" | "copy" | "new"; project: the one edited or copied
 * onTeam: people on the project today, null for a new one
 */
export default function ProjectFormModal({
  mode,
  project,
  onClose,
  onSubmit,
  saving,
  onTeam,
  client,
  mainProjectId,
  clients,
  clientLocked,
  onClient,
  stage,
  onStage,
  sentiment,
  onSentiment,
  priority,
  suggested,
  onPriority,
  people,
  managers,
  managerIds,
  onManagers,
  lockedManagerId,
  leads,
  leadIds,
  onLeads,
  lockedLeadId,
  annotators,
  onAnnotators,
  reviewers,
  onReviewers,
  types,
  onTypes,
  vendors,
  vendorOptions,
  onAddVendor,
  onRemoveVendor,
  files,
  onAddFiles,
  onRemoveFile,
}) {
  const [tab, setTab] = useState("basics");
  const [own, setOwn] = useState(() => ownFields(project));
  const [tried, setTried] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const set = (key) => (value) => setOwn((o) => ({ ...o, [key]: value }));
  const onType = (key) => (e) => set(key)(e.target.value);

  const shared = { client, stage, sentiment, priority, managerIds, leadIds, annotators: annotators || 0, reviewers: reviewers || 0, types, vendors };
  const [saved, setSaved] = useState(() => ({ ...ownFields(project), ...shared }));

  // The page loads the newest copy of the project after the window opens.
  // Fields nobody has touched take the new values.
  const seen = useRef(project);
  useEffect(() => {
    if (seen.current === project) return;
    seen.current = project;
    const fresh = ownFields(project);
    setOwn((o) => Object.fromEntries(Object.keys(fresh).map((k) => [k, same(o[k], saved[k]) ? fresh[k] : o[k]])));
    setSaved((s) => ({ ...s, ...fresh, managerIds, leadIds }));
  }, [project, saved, managerIds, leadIds]);

  const now = { ...own, ...shared };
  const changes = Object.keys(now).filter((k) => !same(now[k], saved[k])).length + (files.length ? 1 : 0);

  const missing = [
    !own.name.trim() && ["basics", "name"],
    !mainProjectId && !client.trim() && ["basics", "client"],
    !own.start_date && ["basics", "start date"],
    !(parseFloat(own.estimated_time_per_task) > 0) && ["work", "annotation time"],
  ].filter(Boolean);

  const hasDevelopers = Boolean(types[DEVELOPER_TYPE_KEY]);
  const count = (v) => parseInt(v, 10) || 0;
  const needed = count(annotators) + count(reviewers) + count(own.others_count) + (hasDevelopers ? count(own.developers_count) : 0) + managerIds.length + leadIds.length;
  const gap = onTeam === null ? null : needed - onTeam;
  const [managerColumns, leadColumns] = shareColumns(managerIds.length, leadIds.length);
  const typesSet = PROJECT_TYPE_CATEGORIES.filter((c) => types[c.key]).length;

  const stageNow = STAGES.find((s) => s.value === stage)?.label || stage;
  const priorityNow = priority === "auto" ? suggested : priority;
  const tabs = [
    { key: "basics", label: "Basics", icon: "folder", note: `${stageNow}, ${priorityNow}` },
    { key: "team", label: "Team", icon: "users", note: leadIds.length ? `${needed} ${needed === 1 ? "person" : "people"} needed` : "No team lead yet", warn: !leadIds.length },
    { key: "work", label: "Work setup", icon: "list", note: `${typesSet} of ${PROJECT_TYPE_CATEGORIES.length} types set` },
  ];

  const status = missing.length
    ? { icon: "alert", colour: tried ? "text-[#A3142D]" : "text-[#8F5200]", text: `Still needed: ${missing.map(([, what]) => what).join(", ")}` }
    : mode !== "edit"
      ? { icon: "checkCircle", colour: "text-[#08664F]", text: "Ready to create" }
      : changes
        ? { icon: "edit", colour: "text-[#8F5200]", text: `${changes} unsaved ${changes === 1 ? "change" : "changes"}` }
        : { icon: "info", colour: "text-muted", text: "No changes yet" };

  const submit = (e) => {
    if (!missing.length) return onSubmit(e);
    e.preventDefault();
    setTried(true);
    return setTab(missing[0][0]);
  };

  const personOf = (id) => people.find((p) => Number(p.id) === Number(id));
  const nameOf = (id) => formatDisplayName(personOf(id)?.name) || "Unknown";
  const has = (ids, id) => ids.some((x) => Number(x) === Number(id));
  const pickable = (list, taken) =>
    list.filter((p) => p.status === "active" && !has(taken, p.id)).map((p) => ({ value: p.id, label: formatDisplayName(p.name) || p.name || "Unknown", src: p.avatar_url }));
  const without = (ids, id) => ids.filter((x) => x !== id);

  const title = own.name.trim() || (mode === "new" ? "New project" : "Untitled project");
  const subtitle = mode === "new" ? "Set up the project, its people and its work" : mode === "copy" ? `Copy of ${project.name.replace(/ \(Copy\)$/, "")}` : `Edit project for ${client || "no client"}`;
  const panel = (key, gapClass) => (tab === key ? `flex animate-fade-in flex-col ${gapClass}` : "hidden");

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[992px] !rounded-[19.2px] text-ink" maxHeight="94vh">
      <form id="project-form" noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center gap-[12.8px] border-b border-line px-4 py-3 sm:px-[20.8px]">
          <span aria-hidden="true" className="grid h-[43.2px] w-[43.2px] shrink-0 place-items-center rounded-[12.8px] bg-brand text-[18.4px] font-bold text-white">
            {title[0].toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-[1.35]">
            <h2 className="truncate text-[19.2px] font-bold tracking-[-.035em]">{title}</h2>
            <p className="truncate text-[12.8px] text-muted">{subtitle}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-[36.8px] w-[36.8px] shrink-0 place-items-center rounded-control border border-line bg-white transition-colors hover:bg-surface-head">
            <Glyph name="x" size={15.2} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav aria-label="Project sections" className="flex shrink-0 gap-[6.4px] border-b border-line bg-[#F7F8FB] p-2 md:w-[204px] md:flex-col md:border-b-0 md:border-r md:px-[11.2px] md:py-[14.4px]">
            {tabs.map((t) => {
              const on = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => setTab(t.key)}
                  className={`flex min-w-0 flex-1 items-center justify-center gap-[10.4px] rounded-control border px-[10.4px] py-[8px] text-left transition-colors md:flex-none md:justify-start md:py-[9.6px] ${on ? "border-[#B9C1F7] bg-white" : "border-transparent hover:bg-surface-head"}`}
                >
                  <span className={`hidden h-[35.2px] w-[35.2px] shrink-0 place-items-center rounded-[9.6px] md:grid ${on ? "bg-brand text-white" : "bg-[#E4E7F2] text-muted"}`}>
                    <Glyph name={t.icon} size={16.8} />
                  </span>
                  <span className="min-w-0 leading-[1.4]">
                    <strong className="block whitespace-nowrap text-[13.6px] font-semibold">{t.label}</strong>
                    <span className={`hidden truncate text-[11.2px] md:block ${t.warn ? "font-semibold text-[#8F5200]" : "text-muted"}`}>{t.note}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div data-form-body className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:px-[22.4px] md:h-[508px]">
            {/* Basics */}
            <div className={panel("basics", "gap-[20.8px]")}>
              <Section icon="folder" tone="brand" title="Project">
                <input type="hidden" name="main_project_id" value={mainProjectId} />
                <input type="hidden" name="project_status" value={stage} />
                <input type="hidden" name="sentiment" value={sentiment} />
                <div className="grid grid-cols-1 gap-[12.8px] sm:grid-cols-2">
                  <Field label="Name" needed>
                    <input type="text" name="name" aria-label="Name" autoFocus={mode !== "edit"} placeholder="Gen2 import v1" value={own.name} onChange={onType("name")} className={FIELD} />
                  </Field>
                  <Field label="Client" needed>
                    <div className={FIELD_WRAP}>
                      <Dropdown editable options={clients.map((c) => ({ value: c, label: c }))} value={client} onChange={onClient} placeholder="Choose or type a name" disabled={clientLocked} />
                    </div>
                  </Field>
                  <Field label="Start date" needed>
                    <div className={FIELD_WRAP}>
                      <DatePicker name="start_date" value={own.start_date} onChange={onType("start_date")} accentColor="indigo" placeholder="Choose a date" />
                    </div>
                  </Field>
                  <Field label="Encord project ID" note="Turns on analytics for this project">
                    <input type="text" name="encord_project_hash" aria-label="Encord project ID" placeholder="Paste the project ID" value={own.encord_project_hash} onChange={onType("encord_project_hash")} className={FIELD} />
                  </Field>
                </div>
              </Section>

              <Section icon="flag" tone="green" title="Stage">
                <div role="radiogroup" aria-label="Stage" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {STAGES.map((s) => (
                    <Choice key={s.value} on={stage === s.value} colour={s.colour} soft={s.soft} onClick={() => onStage(s.value)} className="gap-2 px-1.5 text-[12.8px]">
                      <span style={{ color: s.colour }}>
                        <Glyph name={s.icon} size={16} />
                      </span>
                      {s.label}
                    </Choice>
                  ))}
                </div>
              </Section>

              <div className="grid gap-[20.8px] md:grid-cols-[3fr_2fr]">
                <Section icon="smile" tone="violet" title="Client sentiment">
                  <div role="radiogroup" aria-label="Client sentiment" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SENTIMENTS.map((s) => (
                      <Choice tinted key={s.label} on={sentiment === s.value} colour={s.colour} soft={s.soft} onClick={() => onSentiment(s.value)} className="gap-[4.8px] px-0.5 text-[12px]">
                        <Face on={sentiment === s.value} mouth={s.mouth} colour={s.colour} soft={s.soft} />
                        {s.label}
                      </Choice>
                    ))}
                  </div>
                </Section>
                <Section
                  icon="bolt"
                  tone="amber"
                  title="Priority"
                  aside={
                    <button
                      type="button"
                      aria-pressed={priority === "auto"}
                      title={`${PRIORITY_RULE} Click to always follow the suggestion.`}
                      onClick={() => onPriority("auto")}
                      className="rounded-[10px] transition-opacity hover:opacity-80"
                    >
                      <Pill tone="brand" icon={priority === "auto" ? "check" : undefined}>
                        {suggested} suggested
                      </Pill>
                    </button>
                  }
                >
                  <div role="radiogroup" aria-label="Priority" className="grid grid-cols-4 gap-2">
                    {PRIORITIES.map((p) => (
                      <Choice tinted key={p.value} on={priorityNow === p.value} colour={p.colour} soft={p.soft} onClick={() => onPriority(p.value)}>
                        <strong className="text-[14.4px] font-bold" style={{ color: p.colour }}>
                          {p.value}
                        </strong>
                      </Choice>
                    ))}
                  </div>
                </Section>
              </div>
            </div>

            {/* Team */}
            <div className={panel("team", "gap-[11.2px]")}>
              <div
                className="grid gap-[12.8px] transition-[grid-template-columns] duration-300 ease-out md:[grid-template-columns:minmax(206px,var(--managers))_minmax(206px,var(--leads))]"
                style={{ "--managers": `${managerColumns}fr`, "--leads": `${leadColumns}fr` }}
              >
                <Section box icon="user" tone="brand" title="Program managers">
                  <PeopleGrid
                    columns={managerColumns}
                    count={managerIds.length}
                    add={<AddPicker faces fill label="Add a manager" options={pickable(managers, managerIds)} onAdd={(id) => onManagers([...managerIds, id])} />}
                  >
                    {managerIds.map((id, i) => (
                      <Chip
                        key={id}
                        name={nameOf(id)}
                        src={personOf(id)?.avatar_url}
                        fill
                        title={i === 0 ? "Main manager" : undefined}
                        onRemove={lockedManagerId != null && Number(id) === Number(lockedManagerId) ? undefined : () => onManagers(without(managerIds, id))}
                      />
                    ))}
                  </PeopleGrid>
                </Section>
                <Section
                  box
                  icon="users"
                  tone="amber"
                  title="Team leads"
                  aside={
                    !leadIds.length && (
                      <Pill tone="amber" icon="alert">
                        No lead yet
                      </Pill>
                    )
                  }
                >
                  <PeopleGrid
                    columns={leadColumns}
                    count={leadIds.length}
                    add={<AddPicker faces fill label="Add a team lead" options={pickable(leads, [...leadIds, ...managerIds])} onAdd={(id) => onLeads([...leadIds, id])} />}
                  >
                    {leadIds.map((id) => (
                      <Chip
                        key={id}
                        name={nameOf(id)}
                        src={personOf(id)?.avatar_url}
                        fill
                        note={isTeamLeadDesignation(personOf(id)?.designation) ? undefined : "Temporary"}
                        onRemove={lockedLeadId != null && Number(id) === Number(lockedLeadId) ? undefined : () => onLeads(without(leadIds, id))}
                      />
                    ))}
                  </PeopleGrid>
                </Section>
              </div>

              <section className="overflow-hidden rounded-[13.6px] border border-line">
                <header className="flex min-h-8 flex-wrap items-center gap-[9.6px] px-[15.2px] pt-[13.6px]">
                  <RowTile icon="users" tone="green" size={32} glyph={16} />
                  <h3 className="flex-1 whitespace-nowrap text-[14.4px] font-semibold tracking-[-.02em]">People needed</h3>
                  <span className="text-[12px] text-muted">Managers and leads are counted for you</span>
                </header>
                <div className="flex flex-wrap gap-x-[7.2px] gap-y-3 px-[15.2px] py-[11.2px] md:flex-nowrap">
                  <Counter name="autonex_annotators" label="Annotators" icon="edit" colour="#3442D9" value={annotators} onChange={onAnnotators} />
                  <PlusSign />
                  <Counter name="autonex_reviewers" label="Reviewers" icon="checkCircle" colour="#0B7D62" value={reviewers} onChange={onReviewers} />
                  <PlusSign />
                  <Counter name="others_count" label="Others" icon="users" colour="#6D45DB" value={own.others_count} onChange={set("others_count")} />
                  <PlusSign />
                  {hasDevelopers && (
                    <>
                      <Counter name="developers_count" label="Developers" icon="bolt" colour="#1F6FC0" value={own.developers_count} onChange={set("developers_count")} />
                      <PlusSign />
                    </>
                  )}
                  <FixedCount label="Managers" icon="user" colour="#3442D9" value={managerIds.length} />
                  <PlusSign />
                  <FixedCount label="Leads" icon="users" colour="#B86400" value={leadIds.length} />
                </div>
                <div className="flex flex-wrap items-center gap-x-[12.8px] gap-y-2 border-t border-line bg-[#F3F5FF] px-[15.2px] py-[11.2px]">
                  <strong className="text-[24px] font-bold leading-none tracking-[-.04em]">{needed}</strong>
                  <span className="flex-1 text-[12.8px]">
                    <strong className="font-bold">{needed === 1 ? "person" : "people"} needed</strong>
                    {gap !== null && `, ${onTeam} on the team now`}
                  </span>
                  {gap !== null && <Pill tone={gap > 0 ? "red" : gap < 0 ? "brand" : "green"}>{gap > 0 ? `${gap} short` : gap < 0 ? `${-gap} extra` : "Fully staffed"}</Pill>}
                </div>
              </section>

              <div className="grid gap-[12.8px] md:grid-cols-2">
                <Section box icon="build" tone="blue" title="Workforce vendors">
                  <div className="flex flex-wrap gap-[7.2px]">
                    {vendors.map((name) => (
                      <Chip key={name} name={name} onRemove={() => onRemoveVendor(name)} />
                    ))}
                    <AddPicker allowCreate label="Add a vendor" options={vendorOptions.filter((name) => !vendors.includes(name)).map((name) => ({ value: name, label: name }))} onAdd={onAddVendor} />
                  </div>
                </Section>
                <Section box icon="info" tone="violet" title="All annotators">
                  <div className="flex items-center gap-[11.2px]">
                    <input
                      type="number"
                      min="0"
                      name="annotators_total"
                      aria-label="All annotators, with vendor staff"
                      placeholder="0"
                      value={own.annotators_total}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={onType("annotators_total")}
                      className={`${FIELD} !h-[36.8px] !w-[83px] shrink-0`}
                    />
                    <span className="text-[12px] leading-[1.45] text-muted">With vendor staff. For reference only, not in the sum above.</span>
                  </div>
                </Section>
              </div>
            </div>

            {/* Work setup */}
            <div className={panel("work", "gap-4")}>
              <Section icon="clock" tone="brand" title="Time per task">
                <div className="grid gap-[11.2px] sm:grid-cols-3">
                  <TimeBox name="estimated_time_per_task" label="Annotation" needed unit="minutes" icon="edit" tone="brand" placeholder="30" value={own.estimated_time_per_task} onChange={set("estimated_time_per_task")} />
                  <TimeBox name="review_time_per_task" label="Review" unit="minutes" icon="checkCircle" tone="green" placeholder="15" value={own.review_time_per_task} onChange={set("review_time_per_task")} />
                  <TimeBox name="gearing_ratio" label="Gearing ratio" icon="trend" tone="amber" placeholder="3.1" value={own.gearing_ratio} onChange={set("gearing_ratio")} />
                </div>
              </Section>

              <Section
                icon="list"
                tone="violet"
                title="Project type"
                aside={
                  <Pill tone="brand">
                    {typesSet} of {PROJECT_TYPE_CATEGORIES.length} set
                  </Pill>
                }
              >
                <div className="grid gap-[11.2px] sm:grid-cols-2 md:grid-cols-3">
                  {PROJECT_TYPE_CATEGORIES.map((c) => {
                    const look = TYPE_LOOK[c.key] || { label: c.key, icon: "list", tone: "brand" };
                    return (
                      <div key={c.key} className="flex min-w-0 items-center gap-[10.4px] rounded-[12.8px] border border-line px-3 py-[9px]">
                        <RowTile icon={look.icon} tone={look.tone} size={33.6} glyph={16.8} />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="text-[12px] text-muted">{look.label}</span>
                          <div className={`${FIELD_WRAP} [&_button.justify-between]:!h-[33.6px] [&_button.justify-between]:px-[8px]`}>
                            <Dropdown
                              options={[{ value: "", label: "Not set" }, ...c.subtypes.map((s) => ({ value: s, label: s }))]}
                              value={types[c.key] || ""}
                              placeholder="Not set"
                              onChange={(value) => {
                                const next = { ...types };
                                if (value) next[c.key] = value;
                                else delete next[c.key];
                                onTypes(next);
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section icon="doc" tone="blue" title="Guidelines" aside={<span className="text-[12px] text-muted">{files.length ? `${files.length} ${files.length === 1 ? "file" : "files"} to add` : "No new files"}</span>}>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    onAddFiles(e.dataTransfer.files);
                  }}
                  className={`flex min-h-[72px] flex-wrap items-center justify-center gap-[11.2px] rounded-[13.6px] border-[1.6px] border-dashed p-3 text-[13.6px] transition-colors ${dragging ? "border-brand bg-brand-soft" : "border-[#A9B0C6] bg-[#F7F8FB]"}`}
                >
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      onAddFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <Glyph name="doc" size={20.8} className="text-brand" />
                  Drop files here, or
                  <button type="button" onClick={() => fileInput.current?.click()} className="h-[35.2px] rounded-control border border-[#B9C1F7] bg-white px-[13.6px] text-[12.8px] font-semibold text-brand-dark transition-colors hover:bg-brand-soft">
                    Choose files
                  </button>
                </div>
                {files.length > 0 && (
                  <ul className="flex flex-wrap gap-[7.2px]">
                    {files.map((f) => (
                      <li key={fileKey(f)} className="inline-flex h-[36.8px] max-w-full items-center gap-2 rounded-[10.4px] border border-line pl-3 pr-[4.8px] text-[12.8px] font-semibold">
                        <Glyph name="doc" size={14.4} className="text-brand" />
                        <span className="min-w-0 truncate">{f.name}</span>
                        <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onRemoveFile(f)} className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-[7px] hover:bg-surface-head">
                          <Glyph name="x" size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
          </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-[9.6px] border-t border-line bg-[#F7F8FB] px-4 py-3 sm:px-[20.8px]">
          <p role="status" className={`flex basis-full items-center gap-2 text-[12.8px] font-semibold sm:flex-[1_1_192px] ${status.colour}`}>
            <Glyph name={status.icon} size={16} />
            {status.text}
          </p>
          <button type="button" onClick={onClose} className="h-10 flex-1 rounded-control border border-line bg-white px-[17.6px] text-[13.6px] font-semibold transition-colors hover:bg-surface-head sm:flex-none">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-control bg-brand px-[20.8px] text-[13.6px] font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70 sm:flex-none"
          >
            <Glyph name="check" size={15.2} />
            {saving ? "Saving..." : mode === "edit" ? "Save changes" : mode === "copy" ? "Create copy" : "Create project"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
