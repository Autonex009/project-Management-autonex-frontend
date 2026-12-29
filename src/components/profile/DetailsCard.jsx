/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { Glyph, SOFT } from "../employee/dashParts";
import { ProfileCard } from "./ProfileCards";

const FIELDS = [
  { key: "name", label: "Full name", add: "Add full name", icon: "user", tone: "blue", type: "text", placeholder: "Your name", wide: true },
  { key: "phone", label: "Phone", add: "Add phone", icon: "phone", tone: "green", type: "tel", placeholder: "+91 98765 43210" },
  { key: "doj", label: "Date of joining", add: "Add date of joining", icon: "cal", tone: "amber", type: "date" },
  { key: "mail", label: "Login email", add: "Add login email", icon: "mail", tone: "violet", type: "email", placeholder: "you@example.com" },
  { key: "rzp", label: "Razorpay email", add: "Add Razorpay email", icon: "pay", tone: "blue", type: "email", placeholder: "you@example.com" },
  { key: "slack", label: "Slack member ID", add: "Add Slack member ID", icon: "msg", tone: "brand", type: "text", placeholder: "U0123ABC456" },
  { key: "enc", label: "Encord ID", add: "Add Encord ID", icon: "finger", tone: "red", type: "text", placeholder: "Your Encord ID" },
];

const TILE = "flex min-h-[51px] w-full min-w-0 items-center gap-[10.4px] rounded-control px-3 py-[5px] text-left";
const INPUT = "w-full min-w-0 border-0 bg-transparent p-0 text-[14.4px] font-semibold text-ink outline-none placeholder:font-normal placeholder:text-muted";
const HEAD_BUTTON = "inline-flex h-[34px] items-center gap-[6.4px] whitespace-nowrap rounded-control border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
const MINI_BUTTON = "h-[30.4px] shrink-0 rounded-control-sm border border-line bg-white px-[10.4px] text-[12px] font-semibold text-brand-dark transition-colors hover:bg-surface-head disabled:cursor-not-allowed disabled:opacity-50";

const FieldIcon = ({ field }) => (
  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] ${SOFT[field.tone]}`}>
    <Glyph name={field.icon} size={16} />
  </span>
);

function ReadTile({ field, value, locked, canEdit, onClick }) {
  const look = locked
    ? "border border-line bg-surface-sunken"
    : value || !canEdit
      ? "border border-line bg-white"
      : "border border-dashed border-[#D9A441] bg-[#FFF9EC]";
  const mark = locked ? "lock" : value ? "edit" : "plus";
  const Tag = canEdit ? "button" : "div";
  return (
    <Tag
      {...(canEdit && {
        type: "button",
        onClick,
        "aria-label": locked ? `${field.label}, locked` : value ? `Edit ${field.label.toLowerCase()}` : field.add,
        title: locked ? "Only an admin or HR can change this" : undefined,
      })}
      className={`${TILE} ${look} ${canEdit && !locked ? "transition-colors hover:border-brand" : ""}`}
    >
      <FieldIcon field={field} />
      <span className="min-w-0 flex-1 leading-[1.35]">
        <span className="block text-[12px] text-muted">{field.label}</span>
        <span title={value || undefined} className={`block truncate text-[14.4px] font-semibold ${value ? "text-ink" : canEdit ? "text-[#6B4100]" : "text-muted"}`}>
          {value || (canEdit ? field.add : "Not added")}
        </span>
      </span>
      {canEdit && <Glyph name={mark} size={15.2} className={locked ? "text-muted" : value ? "text-brand-dark" : "text-[#6B4100]"} />}
    </Tag>
  );
}

const EditTile = ({ field, note, noteTone = "text-muted", children, buttons }) => (
  <div className={`${TILE} border-[1.6px] border-brand bg-white`}>
    <FieldIcon field={field} />
    <label className="flex min-w-0 flex-1 flex-col leading-[1.35]">
      <span className="text-[12px] font-semibold text-brand-dark">{field.label}</span>
      {children}
      {note && <span className={`text-[11.2px] ${noteTone}`}>{note}</span>}
    </label>
    {buttons}
  </div>
);

/** A new login email is only saved after a code sent to it is entered. */
function EmailTile({ field, value, autoFocus, email, onClose }) {
  const [step, setStep] = useState("address");
  const [address, setAddress] = useState(value || "");
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(600);
  const next = address.trim().toLowerCase();
  const canSend = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next) && next !== (value || "").trim().toLowerCase() && !email.sending;
  const asking = step === "code";

  useEffect(() => {
    if (!asking) return undefined;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [asking]);

  const send = () => {
    if (!canSend) return;
    email.onRequest(next, () => {
      setCode("");
      setLeft(600);
      setStep("code");
    });
  };
  const verify = () => {
    if (code.length === 6 && left > 0 && !email.verifying) email.onVerify(code, onClose);
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (asking) verify();
      else send();
    }
    if (e.key === "Escape") onClose();
  };

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const note = email.error || (asking ? (left ? `Code sent to ${next}, ends in ${clock}` : "This code has ended") : "We send a code to the new email");

  return (
    <EditTile
      field={asking ? { ...field, label: "Code from your email" } : field}
      note={note}
      noteTone={email.error ? "text-[#A3142D]" : undefined}
      buttons={
        asking && left > 0 ? (
          <button type="button" disabled={code.length !== 6 || email.verifying} onClick={verify} className={MINI_BUTTON}>
            {email.verifying ? "Checking..." : "Verify"}
          </button>
        ) : (
          <button type="button" disabled={!canSend} onClick={send} className={MINI_BUTTON}>
            {email.sending ? "Sending..." : asking ? "Send again" : "Send code"}
          </button>
        )
      }
    >
      {asking ? (
        <input
          key="code"
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={code}
          disabled={!left}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          onKeyDown={onKeyDown}
          className={`${INPUT} tracking-[.25em] tabular-nums`}
        />
      ) : (
        <input key="address" type="email" autoFocus={autoFocus} placeholder={field.placeholder} value={address} onChange={(e) => setAddress(e.target.value)} onKeyDown={onKeyDown} className={INPUT} />
      )}
    </EditTile>
  );
}

/**
 * The person's own details. One click edits one field, "Edit all" opens every field.
 * values: raw values by field key; shown: the text to show where it differs
 * onSave(changes, done): only the fields that changed
 * email: { sending, verifying, error, onRequest, onVerify, onReset }
 */
export default function DetailsCard({ values, shown, canEdit, dojLocked, onLockedClick, saving, onSave, email }) {
  const [editing, setEditing] = useState(null); // null, a field key or "all"
  const [draft, setDraft] = useState({});
  const filled = FIELDS.filter((f) => String(values[f.key] || "").trim()).length;

  const open = (key) => {
    email.onReset();
    setDraft({ ...values });
    setEditing(key);
  };
  const close = () => {
    email.onReset();
    setEditing(null);
  };
  const save = () => {
    if (saving) return;
    const changes = Object.fromEntries(
      FIELDS.filter((f) => f.key !== "mail" && (draft[f.key] || "").trim() !== (values[f.key] || "").trim()).map((f) => [f.key, (draft[f.key] || "").trim()]),
    );
    if (Object.keys(changes).length) onSave(changes, close);
    else close();
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      save();
    }
    if (e.key === "Escape") close();
  };

  return (
    <ProfileCard
      icon="user"
      tone="brand"
      title="My details"
      delay="0.22s"
      aside={
        <>
          <span aria-hidden="true" className="flex w-[80px] gap-[3.2px] sm:w-[134px]">
            {FIELDS.map((f, i) => (
              <i key={f.key} className={`h-[7.2px] flex-1 rounded-[3.2px] ${i < filled ? "bg-[#0B7D62]" : "bg-[#F0DDB2]"}`} />
            ))}
          </span>
          <span className="whitespace-nowrap font-semibold">
            {filled} of {FIELDS.length} filled
          </span>
        </>
      }
      action={
        canEdit &&
        (editing ? (
          <span className="flex gap-[7.2px]">
            <button type="button" onClick={close} disabled={saving} className={`${HEAD_BUTTON} border-line bg-white text-ink hover:bg-surface-head`}>
              Cancel
            </button>
            {editing !== "mail" && (
              <button type="button" onClick={save} disabled={saving} className={`${HEAD_BUTTON} border-[#0B7D62] bg-[#0B7D62] text-white hover:bg-[#096A53]`}>
                <Glyph name="check" size={13.6} />
                {saving ? "Saving..." : "Done"}
              </button>
            )}
          </span>
        ) : (
          <button type="button" onClick={() => open("all")} className={`${HEAD_BUTTON} border-brand bg-brand text-white hover:bg-brand-dark`}>
            <Glyph name="edit" size={13.6} />
            Edit all
          </button>
        ))
      }
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FIELDS.map((f) => {
          const locked = f.key === "doj" && dojLocked;
          const on = !locked && (editing === "all" || editing === f.key);
          return (
            <div key={f.key} className={`grid min-w-0 ${f.wide ? "sm:col-span-2" : ""}`}>
              {!on ? (
                <ReadTile field={f} value={shown[f.key] ?? values[f.key]} locked={locked} canEdit={canEdit} onClick={locked ? onLockedClick : () => open(f.key)} />
              ) : f.key === "mail" ? (
                <EmailTile field={f} value={values.mail} autoFocus={editing === "mail"} email={email} onClose={editing === "mail" ? close : email.onReset} />
              ) : (
                <EditTile field={f} note={f.key === "doj" ? "Use the date in your joining letter" : undefined}>
                  <input
                    type={f.type}
                    max={f.type === "date" ? new Date().toISOString().split("T")[0] : undefined}
                    autoFocus={editing === f.key || f.key === "name"}
                    placeholder={f.placeholder}
                    value={draft[f.key] || ""}
                    onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    onKeyDown={onKeyDown}
                    className={INPUT}
                  />
                </EditTile>
              )}
            </div>
          );
        })}
      </div>
    </ProfileCard>
  );
}
