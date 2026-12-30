/* eslint-disable react/prop-types */
import { useState } from "react";
import { addMonths, format, parseISO, startOfMonth } from "date-fns";
import { Glyph } from "../employee/dashParts";
import { FIELD_WRAP } from "../projects/ProjectFormParts";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import Modal from "../ui/Modal";
import { FOOT_BUTTON, KINDS, PersonHead, Tick, monthsAfter, todayIST } from "./internshipParts";

const NONE = [false, false, false];

/** Counts from the end date, or from today when that would already be over. */
const extendBy = (intern, months, today) => {
  const next = monthsAfter(intern.end_date || today, months);
  return next > today ? next : monthsAfter(today, months);
};

const suggestedDate = (kind, intern, today) => {
  if (kind === "full_time") return format(startOfMonth(addMonths(parseISO(today), 1)), "yyyy-MM-dd");
  if (kind === "end") return intern.end_date || today;
  return extendBy(intern, 2, today);
};

/** What happens after the internship: extend, full-time or end, its date and the three formalities. */
export default function DecideModal({ intern, saving, onClose, onSave, onClear }) {
  const saved = intern.decision;
  const today = todayIST();
  const [kind, setKind] = useState(saved?.kind || "extend");
  const [date, setDate] = useState(saved?.date || suggestedDate("extend", intern, today));
  const [months, setMonths] = useState(saved ? 0 : 2);
  const [steps, setSteps] = useState(saved?.steps || NONE);

  const pickKind = (next) => {
    if (next === kind) return;
    const back = saved?.kind === next;
    setKind(next);
    setDate(back ? saved.date : suggestedDate(next, intern, today));
    setMonths(back ? 0 : 2);
    setSteps(back ? saved.steps : NONE);
  };

  const from = intern.end_date || today;
  const tooEarly = kind === "extend" && !(date > from && date > today);
  const done = steps.filter(Boolean).length;
  const { dateLabel, steps: formalities } = KINDS[kind];

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[640px]" maxHeight="calc(100vh - 32px)">
      <Modal.Header onClose={onClose} className="!px-[19.2px]">
        <PersonHead intern={intern} />
      </Modal.Header>
      <Modal.Body className="!px-[19.2px] !py-[18px]">
        <h3 className="text-[14.4px] font-semibold text-ink">What happens next?</h3>
        <div role="radiogroup" aria-label="What happens next" className="mt-3 grid grid-cols-3 gap-[9.6px]">
          {Object.entries(KINDS).map(([key, k]) => {
            const on = key === kind;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pickKind(key)}
                className={`flex min-w-0 flex-col items-center gap-[8.8px] rounded-[13.6px] border-[1.6px] px-2 pb-[12.8px] pt-[14.4px] text-[13.6px] font-semibold text-ink transition-colors ${on ? "" : "border-line bg-white hover:border-[#A9B0C6]"}`}
                style={on ? { borderColor: k.dark, background: `${k.soft}66` } : undefined}
              >
                <span className="grid h-[38.4px] w-[38.4px] place-items-center rounded-control transition-colors" style={{ background: on ? k.dark : k.soft, color: on ? "#fff" : k.dark }}>
                  <Glyph name={k.icon} size={19.2} />
                </span>
                {k.label}
              </button>
            );
          })}
        </div>

        <div className="mt-[19.2px] grid gap-[19.2px] sm:grid-cols-2">
          <div className="flex flex-col gap-[10.4px]">
            {kind === "extend" && (
              <div className="flex flex-col gap-[7.2px]">
                <span className="text-[12.8px] font-semibold">Extend by</span>
                <div className="flex gap-[6.4px]">
                  {[1, 2, 3].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={months === m}
                      onClick={() => {
                        setMonths(m);
                        setDate(extendBy(intern, m, today));
                      }}
                      className={`h-[36.8px] flex-1 whitespace-nowrap rounded-[10.4px] border-[1.6px] text-[12.8px] font-semibold text-ink transition-colors ${months === m ? "border-brand bg-[#F3F5FF]" : "border-line bg-white hover:border-[#A9B0C6]"}`}
                    >
                      {m} {m === 1 ? "month" : "months"}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className={`flex flex-col gap-[6.4px] ${FIELD_WRAP}`}>
              <span className="text-[12.8px] font-semibold">{dateLabel}</span>
              <DatePicker
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setMonths(0);
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-[7.2px]">
            <span className="text-[12.8px] font-semibold">Formalities</span>
            {formalities.map((label, i) => (
              <button
                key={label}
                type="button"
                role="checkbox"
                aria-checked={steps[i]}
                onClick={() => setSteps(steps.map((v, n) => (n === i ? !v : v)))}
                className="flex h-[36.8px] items-center gap-[9.6px] rounded-[10.4px] border border-line bg-white px-[11.2px] text-left text-[12.8px] font-medium text-ink transition-colors hover:bg-surface"
              >
                <Tick on={steps[i]} colour="#0B7D62" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer className="!px-[19.2px]">
        <span role="status" className="mr-auto min-w-0 flex-1 text-[12.8px] font-semibold" style={{ color: tooEarly ? "#A3142D" : done === 3 ? "#08664F" : "#414863" }}>
          {tooEarly ? "The new date must be later than today and the old end date" : `${done} of 3 formalities done`}
        </span>
        {saved && (
          <Button variant="ghost" className={FOOT_BUTTON} disabled={saving} onClick={onClear} title='Go back to "Not decided"'>
            Clear decision
          </Button>
        )}
        <Button variant="cancel" className={FOOT_BUTTON} onClick={onClose}>
          Cancel
        </Button>
        <Button className={FOOT_BUTTON} disabled={tooEarly || !date} isLoading={saving} loadingText="Saving" onClick={() => onSave({ kind, date, steps })}>
          <Glyph name="check" size={14.4} />
          Save decision
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
