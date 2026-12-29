/* eslint-disable react/prop-types */
import { useState } from "react";
import { addDays, format } from "date-fns";
import { AlertTriangle, Calendar, Clock, RotateCcw, Send } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import DialogHeader from "../ui/DialogHeader";
import Field from "../ui/Field";
import Modal from "../ui/Modal";
import Segmented from "../ui/Segmented";
import Select from "./Select";

const day = (date) => format(date, "yyyy-MM-dd");

/** The end of a chosen day, as the server wants it, or null when it has passed. */
export const endOfDay = (date) => {
  const deadline = new Date(`${date}T23:59:59`);
  return deadline > new Date() ? deadline.toISOString() : null;
};

/**
 * Assigns a test to a cluster. One side is already known, `options` lists the
 * other. `onSubmit(id, schedule)` gets { deadline } or { relative_due_days }.
 */
export function AssignDialog({ title, subtitle, label, options, isPending, onSubmit, onClose }) {
  const [picked, setPicked] = useState(options[0]?.value || "");
  const [mode, setMode] = useState("fixed");
  const [date, setDate] = useState(day(addDays(new Date(), 7)));
  const [days, setDays] = useState(7);

  const submit = (e) => {
    e.preventDefault();
    if (!picked) {
      toast.error(`Choose a ${label.toLowerCase()}`);
      return;
    }
    if (mode === "rolling") {
      onSubmit(Number(picked), { relative_due_days: Math.max(1, Math.min(365, Number(days) || 7)) });
      return;
    }
    const deadline = date && endOfDay(date);
    if (!deadline) {
      toast.error("The deadline must be in the future");
      return;
    }
    onSubmit(Number(picked), { deadline });
  };

  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={Send} title={title} subtitle={subtitle} onClose={onClose} />
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <Modal.Body className="space-y-4">
          <Field label={label}>
            <Select value={picked} onChange={setPicked} ariaLabel={label} className="w-full" options={options} />
          </Field>
          <Field
            label="Deadline"
            hint={mode === "fixed" ? "The same day for everyone, including people who join later" : "Good for groups that keep getting new people"}
          >
            <Segmented
              full
              label="Deadline"
              items={[
                { key: "fixed", label: "Fixed date", icon: Calendar },
                { key: "rolling", label: "Days after joining", icon: Clock },
              ]}
              value={mode}
              onChange={setMode}
              className="mb-1"
            />
            {mode === "fixed" ? (
              <DatePicker value={date} minDate={day(new Date())} onChange={(e) => setDate(e.target.value)} />
            ) : (
              <div className="flex items-center gap-2 text-[13px] text-muted">
                <input type="number" min={1} max={365} aria-label="Days" value={days} onChange={(e) => setDays(e.target.value)} className="input !w-24" />
                days after each person is added
              </div>
            )}
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Assigning...">
            Assign
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

const Choice = ({ type = "radio", checked, disabled, onChange, title, children }) => (
  <label
    className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-[12.5px] transition-colors ${
      checked ? "border-brand-line bg-brand-soft" : "border-line bg-white"
    } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
  >
    <input type={type} checked={checked} disabled={disabled} onChange={onChange} className="mt-0.5 h-[14px] w-[14px] accent-brand" />
    <span>
      <span className="block font-semibold text-ink">{title}</span>
      <span className="block text-muted">{children}</span>
    </span>
  </label>
);

/**
 * Brings back an archived test or cluster under a name that is still free.
 * With `canPublish` set (true or false) it also asks whether to publish it.
 */
export function RestoreDialog({ kind, item, takenNames, canPublish, error, isPending, onSubmit, onClose }) {
  const original = item.title || item.name || "";
  const [name, setName] = useState(original);
  const [publish, setPublish] = useState(canPublish !== false);
  const [assignments, setAssignments] = useState(canPublish !== false);
  const taken = (text) => takenNames.some((n) => String(n || "").trim().toLowerCase() === text.trim().toLowerCase());
  const nameTaken = taken(name);

  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={RotateCcw} title={`Restore ${kind}`} subtitle={original} onClose={onClose} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !nameTaken) onSubmit({ name: name.trim(), publish, assignments: publish && assignments });
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <Modal.Body className="space-y-4">
          {taken(original) && (
            <p className="flex items-start gap-2 rounded-[10px] border border-amber-200 bg-[#FFF8E8] p-3 text-[12.5px] text-ink">
              <AlertTriangle className="mt-0.5 h-[14px] w-[14px] shrink-0 text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
              Another {kind} already uses this name. Choose a different one.
            </p>
          )}
          <Field label="Name" htmlFor="restore-name" required error={nameTaken ? "This name is already in use" : error}>
            <input id="restore-name" className="input" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {canPublish !== undefined && (
            <div className="space-y-2">
              <Choice checked={publish} disabled={!canPublish} onChange={() => setPublish(true)} title="Restore and publish">
                {canPublish ? "People can take it straight away" : "Finish its questions first"}
              </Choice>
              <Choice checked={!publish} onChange={() => setPublish(false)} title="Restore as a draft">
                Edit it before you publish it
              </Choice>
            </div>
          )}
          {publish && (
            <Choice type="checkbox" checked={assignments} onChange={(e) => setAssignments(e.target.checked)} title="Bring back earlier assignments">
              Only those with a deadline that has not passed
            </Choice>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim() || nameTaken} isLoading={isPending} loadingText="Restoring...">
            Restore
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
