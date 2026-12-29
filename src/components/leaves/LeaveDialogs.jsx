/* eslint-disable react/prop-types */
import { useState } from "react";
import { AlertTriangle, CalendarPlus, Clock, Home } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import Dropdown from "../ui/Dropdown";
import Field from "../ui/Field";
import IconTile from "../ui/IconTile";
import Modal from "../ui/Modal";
import { formatDisplayName } from "../../utils/displayName";
import { LEAVE_TYPE_OPTIONS } from "../../utils/leaveTypes";

const Header = ({ icon, tone, title, subtitle, onClose }) => (
  <Modal.Header onClose={onClose}>
    <div className="flex items-center gap-2.5">
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0">
        <h3>{title}</h3>
        {subtitle && <p className="truncate text-[12px] text-muted">{subtitle}</p>}
      </div>
    </div>
  </Modal.Header>
);

const EmployeePicker = ({ employees, value, onChange }) => (
  <Dropdown
    options={employees.map((e) => ({
      value: String(e.id),
      label: [formatDisplayName(e.name), e.employee_type].filter(Boolean).join(", "),
    }))}
    value={value}
    onChange={onChange}
    placeholder="Select employee"
    disabled={employees.length === 0}
    searchable
    searchPlaceholder="Search employees"
  />
);

const HALF_DAYS = [
  { value: "first_half", title: "First half", time: "9:00 AM to 2:00 PM", rule: "Apply at least one day before" },
  { value: "second_half", title: "Second half", time: "2:00 PM to 7:00 PM", rule: "Apply before 2:00 PM the same day" },
];

/** Records a leave for an employee. `onSubmit` gets the finished form. */
export function AddLeaveDialog({ employees, isPrivileged, isPending, minDate, onSubmit, onClose }) {
  const [form, setForm] = useState({ employeeId: "", leaveType: "", startDate: "", endDate: "", reason: "", isSpecialCase: false });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isHalf = form.leaveType === "first_half" || form.leaveType === "second_half";

  const submit = (e) => {
    e.preventDefault();
    const problem = !form.employeeId
      ? "Please select an employee"
      : !form.leaveType
        ? "Please select a leave type"
        : !form.startDate || (!isHalf && !form.endDate)
          ? `Please choose the ${isHalf ? "date" : "dates"}`
          : !form.reason.trim()
            ? "Please enter a reason for this leave"
            : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    onSubmit({ ...form, isHalf, endDate: isHalf ? form.startDate : form.endDate, reason: form.reason.trim() });
  };

  return (
    <Modal isOpen onClose={onClose} size="md">
      <Header icon={CalendarPlus} title="Add leave" subtitle="Record a leave for an employee" onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Employee" required>
            <EmployeePicker employees={employees} value={form.employeeId} onChange={(employeeId) => set({ employeeId })} />
          </Field>
          <Field label="Leave type" required>
            <Dropdown
              options={LEAVE_TYPE_OPTIONS}
              value={form.leaveType}
              onChange={(leaveType) => set({ leaveType })}
              placeholder="Select type"
            />
          </Field>
          {isHalf && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HALF_DAYS.map((h) => (
                <div
                  key={h.value}
                  className={`rounded-[10px] border px-3 py-2.5 text-[12px] ${
                    h.value === form.leaveType ? "border-brand-line bg-brand-soft" : "border-line bg-surface"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    <Clock className="h-[13px] w-[13px] text-brand" strokeWidth={2} aria-hidden="true" />
                    {h.title}
                  </p>
                  <p className="mt-0.5 text-ink">{h.time}</p>
                  <p className="text-muted">{h.rule}</p>
                </div>
              ))}
            </div>
          )}
          <Field label={isHalf ? "Date" : "Start and end date"} required>
            {isHalf ? (
              <DatePicker
                type="date"
                accentColor="indigo"
                value={form.startDate}
                onChange={(e) => set({ startDate: e.target.value, endDate: e.target.value })}
                minDate={minDate}
                required
              />
            ) : (
              <DatePicker
                type="range"
                accentColor="indigo"
                startDate={form.startDate}
                endDate={form.endDate}
                onRangeChange={({ startDate, endDate }) => set({ startDate, endDate })}
                minDate={minDate}
                placeholder="Choose the first and last day"
                required
              />
            )}
          </Field>
          <Field label="Reason" htmlFor="leave-reason" required>
            <textarea
              id="leave-reason"
              rows={3}
              value={form.reason}
              onChange={(e) => set({ reason: e.target.value })}
              placeholder="Why is this leave being recorded?"
              className="input resize-none"
            />
          </Field>
          {isPrivileged && (
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-ink">
              <input
                type="checkbox"
                checked={form.isSpecialCase}
                onChange={(e) => set({ isSpecialCase: e.target.checked })}
                className="h-[14px] w-[14px] cursor-pointer accent-brand"
              />
              Special case: allow more than 5 days in a row
            </label>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} disabled={employees.length === 0}>
            Add leave
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

/** Records one work-from-home day for an employee. */
export function AddWfhDialog({ employees, isPending, minDate, onSubmit, onClose }) {
  const [form, setForm] = useState({ employeeId: "", date: "", reason: "" });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const problem = !form.employeeId
      ? "Please select an employee"
      : !form.date
        ? "Please select a date"
        : !form.reason.trim()
          ? "Please enter a reason"
          : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    onSubmit({ ...form, reason: form.reason.trim() });
  };

  return (
    <Modal isOpen onClose={onClose} size="md">
      <Header icon={Home} title="Add WFH" subtitle="Record a work from home day" onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label="Employee" required>
            <EmployeePicker employees={employees} value={form.employeeId} onChange={(employeeId) => set({ employeeId })} />
          </Field>
          <Field label="Date" required>
            <DatePicker
              type="date"
              accentColor="indigo"
              value={form.date}
              onChange={(e) => set({ date: e.target.value })}
              minDate={minDate}
              required
            />
          </Field>
          <Field label="Reason" htmlFor="wfh-reason" required>
            <textarea
              id="wfh-reason"
              rows={3}
              value={form.reason}
              onChange={(e) => set({ reason: e.target.value })}
              placeholder="Reason for working from home"
              className="input resize-none"
            />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} disabled={employees.length === 0}>
            Add WFH
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

/** An over-limit request can only be approved with a remark. `presets` fill it in one click. */
export function RemarkDialog({ name, kind, presets = [], isPending, onSubmit, onClose }) {
  const [remark, setRemark] = useState("");
  return (
    <Modal isOpen onClose={onClose} size="md">
      <Header icon={AlertTriangle} tone="amber" title="Approve over the limit" subtitle={name} onClose={onClose} />
      <Modal.Body className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink">
          This request goes over the {kind === "wfh" ? "work from home" : "leave"} limit. Add a remark to approve it.
        </p>
        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={remark === preset}
                onClick={() => setRemark(preset)}
                className={`cursor-pointer rounded-md border px-2 py-1 text-[11.5px] font-semibold transition-colors ${
                  remark === preset
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface-sunken text-ink hover:border-brand-line hover:bg-brand-soft"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        )}
        <Field label="Remark" htmlFor="approval-remark" required>
          <textarea
            id="approval-remark"
            rows={3}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="Why is this being approved?"
            className="input resize-none"
          />
        </Field>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="success" isLoading={isPending} disabled={!remark.trim()} onClick={() => onSubmit(remark)}>
          Approve
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
