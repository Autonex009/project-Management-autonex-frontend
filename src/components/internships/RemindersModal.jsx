/* eslint-disable react/prop-types */
import { useState } from "react";
import { Glyph, RowTile } from "../employee/dashParts";
import { Section } from "../projects/ProjectFormParts";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { FOOT_BUTTON, Tick } from "./internshipParts";

const DAYS = [60, 30, 15, 7, 1];
const PEOPLE = [["hr", "HR team"], ["manager", "Manager"], ["lead", "Team lead"], ["intern", "Intern"]];
const CHANNELS = [["portal", "Portal"], ["email", "Email"], ["slack", "Slack"]];

/** "30, 15 and 7 days before" */
export const daysBefore = (days) => {
  const list = [...days].sort((a, b) => b - a);
  const last = list.pop();
  return `${list.length ? `${list.join(", ")} and ` : ""}${last} ${last === 1 && !list.length ? "day" : "days"} before`;
};

const Option = ({ on, tick, onClick, children }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={on}
    onClick={onClick}
    className={`flex h-[41.6px] min-w-0 items-center gap-[8.8px] whitespace-nowrap rounded-[11.2px] border-[1.6px] px-[9.6px] text-[12.8px] font-semibold text-ink transition-colors ${tick ? "" : "justify-center"} ${on ? "border-brand bg-[#F3F5FF]" : "border-line bg-white hover:border-[#A9B0C6]"}`}
  >
    {tick && <Tick on={on} colour="#3442D9" />}
    {children}
  </button>
);

export default function RemindersModal({ settings, example, saving, onClose, onSave }) {
  const [draft, setDraft] = useState(settings);
  const toggle = (key, value) => () =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((x) => x !== value) : [...d[key], value] }));

  const problem = !draft.days.length
    ? "Choose at least one day"
    : !draft.recipients.length
      ? "Choose who gets it"
      : !draft.channels.length
        ? "Choose how to send it"
        : "";
  const nearest = draft.days.length ? Math.min(...draft.days) : 7;

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[640px]" maxHeight="calc(100vh - 32px)">
      <Modal.Header onClose={onClose} className="!px-[19.2px]">
        <div className="flex items-center gap-[11.2px]">
          <RowTile icon="bell" tone="brand" size={36.8} glyph={18.4} />
          <h2 className="!text-[17.6px] tracking-[-.035em]">Internship reminders</h2>
        </div>
      </Modal.Header>
      <Modal.Body className="flex flex-col gap-5 !px-[19.2px] !py-[18px] text-ink">
        <Section icon="clock" tone="amber" title="Days before the end date">
          <div className="grid grid-cols-3 gap-[7.2px] sm:grid-cols-5">
            {DAYS.map((d) => (
              <Option key={d} on={draft.days.includes(d)} onClick={toggle("days", d)}>
                {d} {d === 1 ? "day" : "days"}
              </Option>
            ))}
          </div>
        </Section>

        <button
          type="button"
          role="switch"
          aria-checked={draft.repeat}
          onClick={() => setDraft((d) => ({ ...d, repeat: !d.repeat }))}
          className="flex items-center gap-[11.2px] rounded-[12.8px] border border-line bg-white px-[12.8px] py-[11.2px] text-left transition-colors hover:bg-surface"
        >
          <RowTile icon="retry" tone="red" size={33.6} glyph={16.8} />
          <span className="flex-1 leading-[1.4]">
            <strong className="block text-[13.6px] font-semibold">Keep reminding after the end date</strong>
            <span className="text-[12px] text-muted">Every Monday, until someone decides</span>
          </span>
          <span aria-hidden="true" className={`flex h-6 w-[41.6px] shrink-0 rounded-full p-[2.4px] transition-colors ${draft.repeat ? "bg-[#0B7D62]" : "bg-[#8A92A8]"}`}>
            <i className={`h-[19.2px] w-[19.2px] rounded-full bg-white transition-transform ${draft.repeat ? "translate-x-[17.6px]" : ""}`} />
          </span>
        </button>

        <div className="grid gap-[19.2px] sm:grid-cols-2">
          <Section icon="users" tone="brand" title="Who gets it">
            <div className="grid grid-cols-2 gap-[7.2px]">
              {PEOPLE.map(([key, label]) => (
                <Option key={key} tick on={draft.recipients.includes(key)} onClick={toggle("recipients", key)}>
                  {label}
                </Option>
              ))}
            </div>
          </Section>
          <Section icon="send" tone="green" title="How">
            <div className="grid grid-cols-2 gap-[7.2px]">
              {CHANNELS.map(([key, label]) => (
                <Option key={key} tick on={draft.channels.includes(key)} onClick={toggle("channels", key)}>
                  {label}
                </Option>
              ))}
            </div>
          </Section>
        </div>

        <div className="flex items-center gap-[11.2px] rounded-[12.8px] bg-[#F3F5FF] px-[13.6px] py-3">
          <span className="grid h-[35.2px] w-[35.2px] shrink-0 place-items-center rounded-[8.8px] bg-white text-brand">
            <Glyph name="cal" size={17.6} />
          </span>
          <span className="min-w-0 flex-1 leading-[1.4]">
            <span className="text-[11.2px] text-muted">What they will see</span>
            <strong className="block text-[13.6px] font-semibold">
              {example}&apos;s internship ends in {nearest} {nearest === 1 ? "day" : "days"}. Decide the next step.
            </strong>
          </span>
        </div>
      </Modal.Body>
      <Modal.Footer className="!px-[19.2px]">
        <span role="status" className="mr-auto min-w-0 flex-1 text-[12.8px] font-semibold" style={{ color: problem ? "#A3142D" : "#08664F" }}>
          {problem || `Sent ${daysBefore(draft.days)}`}
        </span>
        <Button variant="cancel" className={FOOT_BUTTON} onClick={onClose}>
          Cancel
        </Button>
        <Button className={FOOT_BUTTON} disabled={Boolean(problem)} isLoading={saving} loadingText="Saving" onClick={() => onSave(draft)}>
          <Glyph name="check" size={14.4} />
          Save reminders
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
