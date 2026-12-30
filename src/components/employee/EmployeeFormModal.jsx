/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { skillApi } from "../../services/api";
import { todayIST } from "../internships/internshipParts";
import { AddPicker, Needed } from "../projects/ProjectFormParts";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import Dropdown from "../ui/Dropdown";
import Logo, { Wordmark } from "../ui/Logo";
import Modal from "../ui/Modal";
import UserAvatar from "../ui/UserAvatar";
import { Glyph, RowTile } from "./dashParts";

// Add and Edit employee. Every size is the design's size x 0.8.

const DESIGNATIONS = ["Admin", "HR", "Annotator/ Reviewer", "Program Manager", "Team Lead", "Developer"];
const TYPES = ["Full-time", "Part-time", "Intern", "Contract"];
const WORK_MODELS = ["WFO", "WFH", "Hybrid"];
// The sign-in role follows the designation; the server applies the same rule.
const ROLES = { Admin: "Admin", HR: "HR", "Program Manager": "Manager", "Team Lead": "Lead" };
const COLOUR = "#2733C2";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_PHOTO = 5 * 1024 * 1024;

const day = (value) => (value ? String(value).split(/[T\s]/)[0] : "");
const isInternType = (type) => type === "Intern" || type === "Trainee";

const toForm = (e) => ({
  name: e?.name || "",
  email: e?.email || "",
  phone: e?.phone || "",
  designation: e?.designation || "Annotator/ Reviewer",
  employee_type: e?.employee_type || "Full-time",
  work_model: e?.work_model || "WFO",
  date_of_joining: day(e?.date_of_joining),
  internship_end_date: day(e?.internship_end_date),
  converted_to_fulltime_at: day(e?.converted_to_fulltime_at),
  working_hours_per_day: String(e?.working_hours_per_day || 8),
  weekly_availability: String(e?.weekly_availability || 40),
  slack_user_id: e?.slack_user_id || "",
  razorpay_email: e?.razorpay_email || "",
  encord_id: e?.encord_id || "",
  skills: e?.skills || [],
});

const same = (a, b) => (Array.isArray(a) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b);

/** What the server expects for one field. An empty text or date is sent as null, which clears it. */
const toServer = (key, value) => {
  if (key === "skills") return value;
  if (key === "working_hours_per_day" || key === "weekly_availability") return parseFloat(value);
  const text = value.trim();
  if (key === "razorpay_email") return text.toLowerCase() || null;
  return text || null;
};

const problemOf = (form, changed) => {
  const hours = parseFloat(form.working_hours_per_day);
  const week = parseFloat(form.weekly_availability);
  const joined = form.date_of_joining;
  if (form.name.trim().length < 2) return "Add a full name to save";
  if (!EMAIL.test(form.email.trim())) return "Add a valid login email to save";
  if (form.razorpay_email.trim() && !EMAIL.test(form.razorpay_email.trim())) return "The Razorpay email is not valid";
  if (!(hours >= 1 && hours <= 24)) return "Hours a day must be from 1 to 24";
  if (!(week >= 1 && week <= 168)) return "Hours a week must be from 1 to 168";
  // Only a date that is being changed can stop the save, so old records stay editable.
  const datesChanged = (key) => changed.includes(key) || changed.includes("date_of_joining");
  if (isInternType(form.employee_type) && joined && form.internship_end_date && datesChanged("internship_end_date") && form.internship_end_date <= joined)
    return "The end date must be after the joining date";
  if (form.employee_type === "Full-time" && joined && form.converted_to_fulltime_at && datesChanged("converted_to_fulltime_at") && form.converted_to_fulltime_at < joined)
    return "Full-time cannot start before the joining date";
  if (!form.skills.length) return "Add one skill to save";
  return "";
};

const INPUT =
  "h-[36.8px] w-full min-w-0 rounded-[10.4px] border border-[#A9B0C6] bg-white px-3 text-[12.8px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15";
const CONTROL =
  "[&_.cursor-text]:h-[36.8px] [&_.cursor-text]:rounded-[10.4px] [&_.cursor-text]:border-[#A9B0C6] [&_.cursor-text]:text-[12.8px] [&_button.justify-between]:h-[36.8px] [&_button.justify-between]:rounded-[10.4px] [&_button.justify-between]:border-[#A9B0C6] [&_button.justify-between]:text-[12.8px]";

// The amber of the "Still missing" box, so an empty field is easy to find.
const EMPTY =
  "[&_input]:!border-dashed [&_button.justify-between]:!border-dashed [&_input:not(:focus)]:!border-[#D9A441] [&_input]:!bg-[#FFF9EC] [&_input]:placeholder:!text-[#8F5200] [&_button.justify-between]:!border-[#D9A441] [&_button.justify-between]:!bg-[#FFF9EC] [&_button.justify-between_*]:!text-[#8F5200]";

const Field = ({ label, needed, empty, onClear, children }) => (
  <div className={`flex min-w-0 flex-col gap-[4.8px] ${CONTROL} ${empty ? EMPTY : ""}`}>
    <span className="flex items-center text-[12px] font-semibold">
      {label}
      {needed && <Needed />}
      {onClear && (
        <button type="button" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`} className="ml-auto font-medium text-brand-dark hover:underline">
          Clear
        </button>
      )}
    </span>
    {children}
  </div>
);

const Part = ({ icon, tone, title, needed, note, className = "", children }) => (
  <section className={`flex min-w-0 flex-col gap-[8.8px] ${className}`}>
    <header className="flex items-center gap-[8.8px]">
      <RowTile icon={icon} tone={tone} size={27.2} glyph={13.6} />
      <h3 className="text-[13.6px] font-semibold tracking-[-.02em]">
        {title}
        {needed && <Needed />}
      </h3>
      {note && <span className="text-[11.2px] text-muted">{note}</span>}
    </header>
    {children}
  </section>
);

const HEXAGON = "36,3 50.3,11.2 64.6,19.5 64.6,36 64.6,52.5 50.3,60.8 36,69 21.7,60.8 7.4,52.5 7.4,36 7.4,19.5 21.7,11.2";

function IdCard({ id, name, designation, photoUrl, canChange, onPhoto, onRemovePhoto }) {
  return (
    <div className="overflow-hidden rounded-[17.6px] border border-line bg-white shadow-[0_10px_21px_rgba(13,18,48,.12)]">
      <div className="relative h-[78.4px] overflow-hidden px-[12.8px] py-3 text-white" style={{ background: COLOUR }}>
        <svg aria-hidden="true" viewBox="0 0 390 200" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" fill="#fff">
          <polygon points={HEXAGON} transform="translate(238 -50) scale(3)" fillOpacity=".09" />
          <polygon points={HEXAGON} transform="translate(318 70) scale(2.4)" fillOpacity=".09" />
          <polygon points={HEXAGON} transform="translate(-60 110) scale(2.6)" fillOpacity=".06" />
        </svg>
        <div className="relative flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-[7.2px]">
            <Logo size={22.4} />
            <Wordmark className="h-[8.8px]" />
          </span>
          {id && (
            <span title="Employee ID" className="flex h-[22.4px] shrink-0 items-center gap-[4.8px] rounded-full bg-[rgba(8,12,50,.32)] px-2 text-[12px] font-bold tabular-nums">
              <Glyph name="card" size={12} />
              {id}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col items-center px-[12.8px] pb-[13.6px]">
        <div className="relative -mt-[38.4px] h-[83.2px] w-[83.2px] rounded-[22.4px] border-4 border-white bg-[linear-gradient(160deg,#FFFFFF,#E4E7F2)] shadow-[0_7px_14px_rgba(13,18,48,.18)]" style={{ "--badge": COLOUR }}>
          <UserAvatar
            src={photoUrl}
            name={name.trim() || "?"}
            size="h-full w-full text-[28px]"
            rounded="rounded-[18.4px]"
            imgClassName="ring-0"
            fallbackClassName="!border-0 bg-transparent !text-[color:var(--badge)] font-bold ring-0"
          />
          {canChange && (
            <label title="Change photo" className="absolute -bottom-[10px] -right-[12px] grid h-[33.6px] w-[33.6px] cursor-pointer place-items-center rounded-full border border-line bg-white text-brand transition-colors focus-within:ring-2 focus-within:ring-brand/30 hover:bg-surface-head">
              <Glyph name="camera" size={14.4} />
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.gif,.webp"
                aria-label="Change photo"
                className="absolute inset-0 cursor-pointer opacity-0"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) onPhoto(file);
                }}
              />
            </label>
          )}
        </div>
        <strong className="mt-[12.8px] max-w-full break-words text-center text-[16px] font-bold leading-[1.25] tracking-[-.03em]">{name.trim() || "New employee"}</strong>
        <span className="mt-0.5 text-[12px] text-muted">{designation}</span>
        {canChange && photoUrl && (
          <button type="button" onClick={onRemovePhoto} className="mt-1 text-[12px] font-semibold text-brand-dark hover:underline">
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}

const STATUSES = [
  ["Active", "#0B7D62", "#EFFAF5"],
  ["Idle", "#D08A00", "#FFF9EC"],
  ["Inactive", "#6B7390", "#fff"],
];

const statusOf = (employee) => {
  if (employee.is_on_leave) return "Inactive";
  return employee.assigned_projects?.length ? "Active" : "Idle";
};

/** Shown, not chosen: the app works the status out from leave and projects. */
function Status({ employee }) {
  const now = statusOf(employee);
  return (
    <div className="flex flex-col gap-[7.2px]">
      <span className="flex items-baseline justify-between text-[12px] font-semibold">
        Status
        <span className="text-[11.2px] font-normal text-muted">From leave and projects</span>
      </span>
      <ul className="flex flex-col gap-[5.6px]">
        {STATUSES.map(([label, colour, soft]) => {
          const on = label === now;
          return (
            <li
              key={label}
              aria-current={on || undefined}
              className={`flex h-[35.2px] items-center gap-[8.8px] rounded-[10.4px] border-[1.6px] px-[11.2px] text-[12.8px] font-semibold ${on ? "" : "border-line bg-white text-muted"}`}
              style={on ? { borderColor: colour, background: soft } : undefined}
            >
              <i aria-hidden="true" className="h-[8.8px] w-[8.8px] rounded-full" style={{ background: colour }} />
              {label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const MISSING = [
  ["phone", "phone"],
  ["date_of_joining", "date of joining"],
  ["internship_end_date", "internship end date"],
  ["slack_user_id", "Slack ID"],
  ["razorpay_email", "Razorpay email"],
  ["encord_id", "Encord ID"],
];

/** Names in the design's chip, without a remove button: they come from the person's projects. */
function Managers({ names }) {
  if (!names.length) return <p className="text-[12.8px] text-muted">None yet. They come with a project.</p>;
  const shown = names.length > 4 ? names.slice(0, 3) : names;
  const rest = names.slice(shown.length);
  const chip = "inline-flex h-[33.6px] items-center gap-2 rounded-[10.4px] border border-line bg-white pl-[5.6px] pr-3 text-[12.8px] font-semibold";
  return (
    <div className="flex flex-wrap gap-[6.4px]">
      {shown.map((name) => (
        <span key={name} className={chip}>
          <UserAvatar name={name} size="h-[25.6px] w-[25.6px] text-[10.4px]" rounded="rounded-[7px]" fallbackClassName="bg-[#E1E4FB] text-brand-dark font-bold ring-0" />
          {name}
        </span>
      ))}
      {rest.length > 0 && (
        <span className={`${chip} !pl-3`} title={rest.join(", ")}>
          +{rest.length} more
        </span>
      )}
    </div>
  );
}

/**
 * `employee` is null when adding. `onSave({ data, photo })` gets only the changed fields when
 * editing; `photo` is a File, null to remove it, or undefined when it stays.
 */
export default function EmployeeFormModal({ employee, skills: knownSkills, saving, onClose, onSave }) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState({});
  const [photo, setPhoto] = useState(undefined);

  // Edits sit on top of the record, so fresher data can arrive without losing what was typed.
  const original = useMemo(() => toForm(employee), [employee]);
  const form = { ...original, ...edits };
  const set = (key) => (value) => setEdits((e) => ({ ...e, [key]: value }));
  const typed = (key) => (e) => set(key)(e.target.value);

  const isIntern = isInternType(form.employee_type);
  const isFullTime = form.employee_type === "Full-time";
  const hidden = (key) => (key === "internship_end_date" && !isIntern) || (key === "converted_to_fulltime_at" && !isFullTime);
  const changed = Object.keys(form).filter((key) => !hidden(key) && !same(form[key], original[key]));
  const count = changed.length + (photo === undefined ? 0 : 1);
  const problem = problemOf(form, changed);
  const missing = MISSING.filter(([key]) => !hidden(key) && !form[key].trim()).map(([, label]) => label).join(", ");
  // Not while adding someone: there every field starts empty.
  const empty = (key) => Boolean(employee) && !form[key].trim();

  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!photo) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const photoUrl = photo === null ? null : preview || employee?.avatar_url;

  const pickPhoto = (file) => {
    if (file.size > MAX_PHOTO) toast.error("Max photo size is 5 MB");
    else setPhoto(file);
  };

  const addSkill = async (skill) => {
    if (form.skills.includes(skill)) return;
    set("skills")([...form.skills, skill]);
    if (knownSkills.some((s) => s.name === skill)) return;
    try {
      await skillApi.create({ name: skill });
      queryClient.invalidateQueries({ queryKey: ["skills"] });
    } catch {
      toast.error("Could not add this skill to the shared list");
    }
  };
  const deleteSkill = async (skill) => {
    const saved = knownSkills.find((s) => s.name === skill);
    try {
      if (saved) await skillApi.delete(saved.id);
      queryClient.invalidateQueries({ queryKey: ["skills"] });
      toast.success(`Skill "${skill}" deleted`);
    } catch {
      toast.error("Failed to delete skill");
    }
  };

  const canSave = !problem && (!employee || count > 0) && !saving;
  const submit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    const keys = employee ? changed : Object.keys(form).filter((key) => !hidden(key));
    onSave({ data: Object.fromEntries(keys.map((key) => [key, toServer(key, form[key])])), photo });
  };

  const status = problem
    ? ["alert", "#A3142D", problem]
    : !employee
      ? ["info", "#414863", "Ready to add"]
      : count
        ? ["edit", "#8F5200", `${count} unsaved ${count === 1 ? "change" : "changes"}`]
        : ["info", "#414863", "No changes yet"];

  const withCurrent = (options, value) => (options.includes(value) ? options : [...options, value]);
  const managers = (employee?.managers || []).filter((name) => name && name !== "Unassigned");
  const text = (key, props) => <input value={form[key]} onChange={typed(key)} className={INPUT} {...props} />;
  const number = (key, label, max) => text(key, { type: "number", step: "0.5", min: "1", max, "aria-label": label, onWheel: (e) => e.currentTarget.blur() });
  const date = (key, props) => <DatePicker value={form[key]} onChange={typed(key)} {...props} />;
  const clearer = (key) => (form[key] ? () => set(key)("") : undefined);

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[1112px] md:min-h-[min(669px,calc(100vh-32px))]" maxHeight="calc(100vh - 32px)">
      <Modal.Header onClose={onClose} className="!px-[19.2px] !py-[11.2px]">
        <div className="flex items-center gap-[11.2px]">
          <RowTile icon={employee ? "edit" : "user"} tone="brand" size={33.6} glyph={16.8} />
          <h2 className="!text-[17.6px] tracking-[-.035em]">{employee ? "Edit employee" : "Add employee"}</h2>
        </div>
      </Modal.Header>
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col text-ink">
        <div data-form-body className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:items-stretch">
          <aside className="flex shrink-0 flex-col gap-[14.4px] border-b border-line bg-[#F4F5FA] p-4 md:w-[225.6px] md:border-b-0 md:border-r">
            <IdCard
              id={employee?.id}
              name={form.name}
              designation={form.designation}
              photoUrl={photoUrl}
              canChange={Boolean(employee)}
              onPhoto={pickPhoto}
              onRemovePhoto={() => setPhoto(photo || !employee?.avatar_url ? undefined : null)}
            />
            {employee && employee.status !== "archived" && <Status employee={employee} />}
            {missing && (
              <div className="flex gap-[8.8px] rounded-[11.2px] bg-[#FFF3DB] px-[11.2px] py-[9.6px] text-[12px] leading-[1.4] text-[#6B4100]">
                <Glyph name="info" size={15.2} />
                <span>
                  <strong className="block font-bold">Still missing</strong>
                  {missing.charAt(0).toUpperCase() + missing.slice(1)}
                </span>
              </div>
            )}
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-[16.8px] px-[19.2px] pb-[17.6px] pt-4">
            <Part icon="user" tone="brand" title="Personal">
              <div className="grid gap-x-[11.2px] gap-y-[10.4px] sm:grid-cols-3">
                <Field label="Full name" empty={empty("name")} needed>{text("name", { "aria-label": "Full name", autoFocus: !employee })}</Field>
                <Field label="Login email" empty={empty("email")} needed>{text("email", { type: "email", "aria-label": "Login email", placeholder: "you@example.com" })}</Field>
                <Field label="Phone" empty={empty("phone")}>{text("phone", { type: "tel", "aria-label": "Phone", placeholder: "+91 00000 00000", maxLength: 32 })}</Field>
              </div>
            </Part>

            <Part icon="case" tone="green" title="Job">
              <div className="grid gap-x-[11.2px] gap-y-[10.4px] sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Designation" needed>
                  <Dropdown options={withCurrent(DESIGNATIONS, form.designation)} value={form.designation} onChange={set("designation")} />
                </Field>
                <Field label="Employment type" needed>
                  <Dropdown options={withCurrent(TYPES, form.employee_type)} value={form.employee_type} onChange={set("employee_type")} />
                </Field>
                <Field label="System role">
                  <span title="Follows the designation" className="flex h-[36.8px] items-center justify-between rounded-[10.4px] border border-line bg-surface-sunken px-3 text-[12.8px]">
                    {ROLES[form.designation] || "Employee"}
                    <Glyph name="lock" size={12.8} className="text-muted" />
                  </span>
                </Field>
                <Field label="Work model" needed>
                  <Dropdown options={withCurrent(WORK_MODELS, form.work_model)} value={form.work_model} onChange={set("work_model")} />
                </Field>
                <Field label="Date of joining" empty={empty("date_of_joining")} onClear={clearer("date_of_joining")}>{date("date_of_joining", { maxDate: todayIST() })}</Field>
                {isIntern && (
                  <Field label="Internship end date" empty={empty("internship_end_date")} onClear={clearer("internship_end_date")}>{date("internship_end_date")}</Field>
                )}
                {isFullTime && (
                  <Field label="Full-time from" onClear={clearer("converted_to_fulltime_at")}>{date("converted_to_fulltime_at")}</Field>
                )}
                <Field label="Hours a day" needed>{number("working_hours_per_day", "Hours a day", "24")}</Field>
                <Field label="Hours a week" needed>{number("weekly_availability", "Hours a week", "168")}</Field>
              </div>
            </Part>

            <Part icon="link" tone="violet" title="Accounts">
              <div className="grid gap-x-[11.2px] gap-y-[10.4px] sm:grid-cols-3">
                <Field label="Slack member ID" empty={empty("slack_user_id")}>{text("slack_user_id", { "aria-label": "Slack member ID", placeholder: "U0123456789" })}</Field>
                <Field label="Razorpay email" empty={empty("razorpay_email")}>{text("razorpay_email", { type: "email", "aria-label": "Razorpay email", placeholder: "you@example.com" })}</Field>
                <Field label="Encord ID" empty={empty("encord_id")}>{text("encord_id", { "aria-label": "Encord ID", placeholder: "Paste the Encord ID" })}</Field>
              </div>
            </Part>

            <div className="flex flex-wrap gap-x-[19.2px] gap-y-[16.8px]">
              {employee && (
                <Part icon="users" tone="amber" title="Reporting managers" note="From their projects" className="flex-[1.2_1_340px]">
                  <Managers names={managers} />
                </Part>
              )}
              <Part icon="spark" tone="blue" title="Skills" needed className="flex-[1_1_300px]">
                <div className="flex flex-wrap gap-[6.4px]">
                  {form.skills.map((skill) => (
                    <span key={skill} className="inline-flex h-[33.6px] items-center gap-2 rounded-[10.4px] border border-line bg-[#F3F5FF] pl-[11.2px] pr-1 text-[12.8px] font-semibold">
                      {skill}
                      <button type="button" aria-label={`Remove ${skill}`} onClick={() => set("skills")(form.skills.filter((x) => x !== skill))} className="grid h-[26px] w-[26px] place-items-center rounded-[7px] transition-colors hover:bg-brand-soft">
                        <Glyph name="x" size={12} />
                      </button>
                    </span>
                  ))}
                  <AddPicker
                    label="Add a skill"
                    allowCreate
                    options={knownSkills.filter((s) => !form.skills.includes(s.name)).map((s) => ({ value: s.name, label: s.name }))}
                    onAdd={addSkill}
                    onDelete={deleteSkill}
                  />
                </div>
              </Part>
            </div>
          </div>
        </div>
        <Modal.Footer className="!px-[19.2px]">
          <span role="status" className="mr-auto flex min-w-0 flex-1 items-center gap-2 text-[12.8px] font-semibold" style={{ color: status[1] }}>
            <Glyph name={status[0]} size={15.2} />
            {status[2]}
          </span>
          <Button variant="cancel" className="!h-[38.4px] !min-h-0 !px-[17.6px] !text-[12.8px]" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="!h-[38.4px] !min-h-0 !px-[17.6px] !text-[12.8px]" disabled={!canSave} isLoading={saving} loadingText="Saving">
            <Glyph name="check" size={14.4} />
            {employee ? "Save changes" : "Add employee"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
