/* eslint-disable react/prop-types */
import { useState } from "react";
import { Glyph } from "../employee/dashParts";
import { FIELD_WRAP } from "../projects/ProjectFormParts";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import Modal from "../ui/Modal";
import { FOOT_BUTTON, PersonHead, longDate } from "./internshipParts";

/** For an intern without an end date. No formalities: it only records the date. */
export default function SetDateModal({ intern, saving, onClose, onSave, onDecide }) {
  const [date, setDate] = useState("");
  const tooEarly = Boolean(date && intern.start_date && date <= intern.start_date);

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[480px]">
      <Modal.Header onClose={onClose} className="!px-[19.2px]">
        <PersonHead intern={intern} />
      </Modal.Header>
      <Modal.Body className="!px-[19.2px] !py-[18px]">
        <div className={`flex flex-col gap-[6.4px] ${FIELD_WRAP}`}>
          <span className="text-[12.8px] font-semibold">Internship end date</span>
          <DatePicker value={date} onChange={(e) => setDate(e.target.value)} />
          <span className="text-[12px]" style={{ color: tooEarly ? "#A3142D" : "#414863" }}>
            {tooEarly ? "Must be after the start date, " : "Started "}
            {intern.start_date ? longDate(intern.start_date) : "on a date nobody has filled in"}
          </span>
        </div>
      </Modal.Body>
      <Modal.Footer className="!px-[19.2px]">
        <Button variant="link" className="mr-auto !text-[12.8px]" onClick={onDecide}>
          Decide the next step
        </Button>
        <Button variant="cancel" className={FOOT_BUTTON} onClick={onClose}>
          Cancel
        </Button>
        <Button className={FOOT_BUTTON} disabled={!date || tooEarly} isLoading={saving} loadingText="Saving" onClick={() => onSave(date)}>
          <Glyph name="check" size={14.4} />
          Save date
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
