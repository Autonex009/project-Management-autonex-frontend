/* eslint-disable react/prop-types */
import { format, parseISO } from "date-fns";
import { Glyph, RowTile } from "../employee/dashParts";

const KINDS = {
  apply_leave: { title: "Send this leave request?", icon: "cal", tone: "brand", yes: "Send request" },
  apply_wfh: { title: "Send this work from home request?", icon: "home", tone: "violet", yes: "Send request" },
  cancel_leave: { title: "Cancel this leave?", icon: "cal", tone: "red", yes: "Cancel leave" },
};

const day = (iso) => (iso ? format(parseISO(iso), "EEE d MMM yyyy") : "");
const dayCount = (n) => `${n} ${n === 1 ? "day" : "days"}`;

/** Shows what the assistant is about to do and asks for a yes or no first. */
export default function ConfirmationCard({ action, details, onConfirm, onCancel, isLoading }) {
  const kind = KINDS[action];
  if (!details || !kind) return null;
  const from = details.start_date || details.wfh_date;
  const facts = [
    ["Type", details.leave_type_label],
    ["When", from === details.end_date || !details.end_date ? day(from) : `${day(from)} to ${day(details.end_date)}`],
    ["Working days", details.working_days],
    ["Reason", details.reason],
    ["Status", details.status && details.status.charAt(0).toUpperCase() + details.status.slice(1)],
    ["Left after this", details.balance_after != null ? dayCount(details.balance_after) : null],
  ].filter(([, value]) => value != null && value !== "");
  return (
    <div className="chat-pop overflow-hidden rounded-[14.4px] border border-[#D3D8EE] bg-white shadow-[0_3px_11px_-5px_rgba(39,51,194,.18)]">
      <div className="flex items-center gap-[9.6px] border-b border-line-soft px-[12.8px] py-[9.6px]">
        <RowTile icon={kind.icon} tone={kind.tone} size={30.4} glyph={15.2} />
        <strong className="text-[12.8px] font-semibold">{kind.title}</strong>
      </div>
      <dl className="flex flex-col gap-[6.4px] px-[12.8px] py-[9.6px] text-[12px]">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {details.will_be_unpaid && (
        <p className="mx-[12.8px] mb-[9.6px] flex items-center gap-2 rounded-[10.4px] bg-[#FFF3DB] px-[11.2px] py-2 text-[12px] text-[#5A3A00]">
          <Glyph name="info" size={14.4} />
          {dayCount(details.unpaid_days)} of this will be unpaid.
        </p>
      )}
      <div className="flex gap-2 border-t border-line-soft px-[12.8px] py-[9.6px]">
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="h-[33.6px] flex-1 rounded-control-sm border border-line bg-white text-[12px] font-semibold transition-colors hover:bg-surface-head disabled:opacity-60"
        >
          No, go back
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isLoading}
          className={`h-[33.6px] flex-1 rounded-control-sm text-[12px] font-semibold text-white transition-colors disabled:opacity-60 ${
            action === "cancel_leave" ? "bg-[#C0233D] hover:bg-[#A3142D]" : "bg-brand hover:bg-brand-dark"
          }`}
        >
          {isLoading ? "Sending" : kind.yes}
        </button>
      </div>
    </div>
  );
}
