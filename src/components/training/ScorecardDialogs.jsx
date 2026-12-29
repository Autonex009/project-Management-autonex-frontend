/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { AlertTriangle, Calendar, CheckCircle2, ChevronDown, FileText, MinusCircle, RefreshCw, ShieldAlert, Video, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { assessmentApi } from "../../services/api";
import { formatDisplayName } from "../../utils/displayName";
import Button from "../ui/Button";
import DatePicker from "../ui/DatePicker";
import DialogHeader from "../ui/DialogHeader";
import EmptyState from "../ui/EmptyState";
import Field from "../ui/Field";
import LoadingSpinner from "../ui/LoadingSpinner";
import Modal from "../ui/Modal";
import Segmented from "../ui/Segmented";
import { tileOf, toneOf } from "../ui/tones";
import { endOfDay } from "./AssignDialogs";
import { plural } from "./trainingStyles";

const EVENTS = {
  tab_switch: "Switched tab",
  window_blur: "Left the window",
  fullscreen_exit: "Left full screen",
  camera_lost: "Camera dropped",
  multiple_faces: "More than one face",
  no_face: "No face seen",
};
const RECORDINGS = { ready: "Ready", purged: "Deleted", verified: "Camera checked", none: "None" };

const sentence = (text) => {
  const words = String(text || "").replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const stamp = (value) => format(new Date(value), "d MMM yyyy, h:mm a");
const personAndTest = (row) => [formatDisplayName(row?.employee_name), row?.assessment_title].filter(Boolean).join(", ");

export const formatDuration = (seconds) => {
  const s = Math.max(0, Math.round(Number(seconds || 0)));
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
};

/**
 * Plays a test recording. The signed link is asked for only when this opens
 * and is kept for less time than the server keeps it valid.
 */
export function VideoDialog({ target, onClose }) {
  const player = useRef(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["recordingPlayUrl", target.attemptId],
    queryFn: () => assessmentApi.getRecordingPlayUrl(target.attemptId),
    staleTime: 20 * 60 * 1000,
    gcTime: 25 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    const video = player.current;
    return () => {
      if (!video) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [data?.play_url]);

  const size = data?.file_size_bytes ? `${(data.file_size_bytes / 1048576).toFixed(1)} MB` : "";
  return (
    <Modal isOpen onClose={onClose} size="2xl">
      <DialogHeader
        icon={Video}
        tone="blue"
        title="Test recording"
        subtitle={[formatDisplayName(target.candidateName), target.assessmentTitle, target.attemptNumber && `attempt ${target.attemptNumber}`].filter(Boolean).join(", ")}
        onClose={onClose}
      />
      <Modal.Body className="space-y-3">
        {isLoading ? (
          <div className="grid aspect-video place-items-center rounded-xl border border-line bg-surface">
            <LoadingSpinner size="md" text="Loading the recording" />
          </div>
        ) : data?.play_url ? (
          <>
            <video ref={player} key={data.play_url} src={data.play_url} controls controlsList="nodownload" preload="metadata" playsInline className="max-h-[62vh] w-full rounded-xl bg-black" />
            <p className="flex flex-wrap justify-between gap-2 text-[12px] text-muted">
              <span>{size}</span>
              {data.expires_at && <span>Deleted on {stamp(data.expires_at)}</span>}
            </p>
          </>
        ) : (
          <EmptyState
            icon={AlertTriangle}
            tone="amber"
            title={error?.response?.status === 410 ? "This recording was deleted" : "No recording to play"}
            description={typeof error?.response?.data?.detail === "string" ? error.response.data.detail : "Recordings are kept for 7 days"}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export function RetestDialog({ row, isPending, onSubmit, onClose }) {
  const [reason, setReason] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (reason.trim()) onSubmit(reason.trim());
    else toast.error("Please give a reason. It is kept in the audit log.");
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={RefreshCw} title="Give a retest" subtitle={personAndTest(row)} onClose={onClose} />
      <form onSubmit={submit}>
        <Modal.Body>
          <Field label="Reason" htmlFor="retest-reason" required hint="Kept in the audit log">
            <textarea id="retest-reason" rows={3} autoFocus className="input" placeholder="Network dropped during the first attempt" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Saving...">
            Give retest
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

export function ExtendPersonDialog({ row, isPending, onSubmit, onClose }) {
  const now = new Date();
  const due = row.effective_deadline ? new Date(row.effective_deadline) : now;
  const [date, setDate] = useState(format(addDays(due > now ? due : now, 3), "yyyy-MM-dd"));
  const [reason, setReason] = useState("Approved individual extension");
  const submit = (e) => {
    e.preventDefault();
    const deadline = date && endOfDay(date);
    if (deadline) onSubmit(deadline, reason.trim() || "Approved individual extension");
    else toast.error("The deadline must be in the future");
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <DialogHeader icon={Calendar} title="Extend deadline" subtitle={personAndTest(row)} onClose={onClose} />
      <form onSubmit={submit}>
        <Modal.Body className="space-y-4">
          <Field label="New deadline" hint="For this person only">
            <DatePicker value={date} minDate={format(now, "yyyy-MM-dd")} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Reason" htmlFor="extend-reason">
            <input id="extend-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending} loadingText="Saving...">
            Save deadline
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

const Heading = ({ children, count }) => (
  <h4 className="text-[13px] font-semibold text-ink">
    {children}
    {count != null && <span className="ml-1.5 font-normal text-muted">{count}</span>}
  </h4>
);

const Tile = ({ label, value, note, tone }) => (
  <div className={`flex min-w-0 flex-col gap-0.5 rounded-[10px] border p-[11px] leading-[1.35] ${tone ? tileOf(tone) : "border-line bg-surface text-ink"}`}>
    <span className="text-[11.5px] text-ink">{label}</span>
    <strong className="text-[15px] font-bold">{value}</strong>
    {note && <span className="text-[11px] text-muted">{note}</span>}
  </div>
);

/** Bars for each question group of an attempt. */
function GroupScores({ breakdown }) {
  const groups = Array.isArray(breakdown)
    ? breakdown
    : Object.entries(breakdown || {}).map(([category_id, stats]) => ({ category_id, ...stats }));
  if (groups.length === 0) return null;
  return (
    <section className="space-y-2.5">
      <Heading>Score by group</Heading>
      <div className="grid gap-x-6 gap-y-2.5 rounded-xl border border-line p-3.5 sm:grid-cols-2">
        {groups.map((g) => {
          const got = g.score ?? g.correct_count ?? 0;
          const of = g.max_score ?? g.total_questions ?? 0;
          const share = Math.max(0, Math.min(100, Math.round(Number(g.accuracy_percent ?? (of ? (got / of) * 100 : 0)))));
          return (
            <div key={g.category_id || g.category_name || g.name} className="flex items-center gap-2 text-[12px]">
              <span className="w-[42%] shrink-0 truncate" title={g.category_name || g.name}>
                {g.category_name || g.name}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded bg-[#E9ECF4]">
                <div className="h-2 origin-left animate-grow-x rounded bg-brand" style={{ width: `${share}%` }} />
              </div>
              <span className="w-[70px] text-right text-muted">
                <b className="text-ink">
                  {got}/{of}
                </b>{" "}
                {share}%
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const KINDS = {
  correct: { icon: CheckCircle2, tone: "green" },
  wrong: { icon: XCircle, tone: "red" },
  skipped: { icon: MinusCircle, tone: "neutral" },
};

function Answer({ entry }) {
  const [open, setOpen] = useState(false);
  const { item, number, chosen, answered, kind } = entry;
  const { icon: Icon, tone } = KINDS[kind];
  const options = Array.isArray(item.options) ? item.options : [];
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[40px] w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-[12.5px] hover:bg-surface">
        <Icon className={`h-[15px] w-[15px] shrink-0 ${toneOf(tone).text}`} strokeWidth={2} aria-label={kind} />
        <span className="w-7 shrink-0 text-muted">Q{number}</span>
        <span className="min-w-0 flex-1 truncate text-ink">{item.question || item.question_id}</span>
        <span className="hidden shrink-0 text-muted sm:block">{item.category_name}</span>
        <span className="w-14 shrink-0 text-right text-muted">{plural(Number(item.marks ?? 0), "mark")}</span>
        <ChevronDown className={`h-[14px] w-[14px] shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-line-faint bg-surface px-3.5 py-3 text-[12.5px]">
          {item.question && <p className="font-semibold leading-normal text-ink">{item.question}</p>}
          {options.length > 0 ? (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {options.map((text, i) => {
                const right = i === Number(item.correct_index);
                const picked = answered && i === Number(chosen);
                return (
                  <li key={i} className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 ${right ? tileOf("green") : picked ? tileOf("red") : "border-line bg-white"}`}>
                    <b className="shrink-0">{String.fromCharCode(65 + i)}</b>
                    <span className="min-w-0 flex-1 text-ink">{text}</span>
                    {(right || picked) && (
                      <span className="shrink-0 text-[11.5px] font-semibold">{right ? (picked ? "Picked, correct" : "Correct") : "Picked"}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted">
              The question text was not saved for this attempt.
              {answered ? ` Picked option ${Number(chosen) + 1}.` : ""}
              {item.correct_index != null ? ` Option ${Number(item.correct_index) + 1} is correct.` : ""}
            </p>
          )}
          {!answered && <p className="text-muted">Not answered</p>}
          {item.explanation && <p className="leading-normal text-muted">{item.explanation}</p>}
        </div>
      )}
    </div>
  );
}

function Answers({ items }) {
  const [show, setShow] = useState("all");
  if (!Array.isArray(items) || items.length === 0) return null;
  const entries = items.map((item, i) => {
    const chosen = item.user_choice ?? item.selected_index;
    const answered = chosen !== null && chosen !== undefined;
    return { item, number: i + 1, chosen, answered, kind: item.is_correct ? "correct" : answered ? "wrong" : "skipped" };
  });
  const count = (kind) => entries.filter((e) => e.kind === kind).length;
  const visible = show === "all" ? entries : entries.filter((e) => e.kind === show);
  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>Answers</Heading>
        <Segmented
          accent
          label="Answers"
          size="sm"
          value={show}
          onChange={setShow}
          items={[
            { key: "all", label: "All", count: entries.length },
            { key: "wrong", label: "Wrong", count: count("wrong") },
            { key: "skipped", label: "Not answered", count: count("skipped") },
            { key: "correct", label: "Correct", count: count("correct") },
          ]}
        />
      </div>
      {visible.length === 0 ? (
        <p className="text-[12.5px] text-muted">None</p>
      ) : (
        <div className="divide-y divide-line-faint overflow-hidden rounded-xl border border-line">
          {visible.map((e) => (
            <Answer key={e.item.question_id || e.number} entry={e} />
          ))}
        </div>
      )}
    </section>
  );
}

function Attempt({ attempt: a, assignedAt }) {
  const result = a.result_summary || {};
  const when = a.submitted_at || a.started_at;
  const early = when && assignedAt && new Date(a.started_at || when) < new Date(assignedAt);
  const tone = a.passed === true ? "green" : a.passed === false ? "red" : null;
  const video = a.recording_status || (a.camera_verified ? "verified" : "none");
  return (
    <div className="space-y-5">
      {a.is_flagged && (
        <p className="flex items-start gap-2 rounded-[10px] border border-[#EBC06A] bg-[#FFF8E8] px-3.5 py-2.5 text-[12.5px] text-ink">
          <ShieldAlert className="mt-0.5 h-[14px] w-[14px] shrink-0 text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
          <span>
            <b>Integrity alert.</b> {sentence(a.flag_reason) || "The limit for leaving the test was passed"}
          </span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-[7px] sm:grid-cols-3 lg:grid-cols-6">
        <Tile
          label="Result"
          tone={tone}
          value={a.passed === true ? "Passed" : a.passed === false ? "Failed" : a.status === "abandoned" ? "Timed out" : "In progress"}
          note={when ? `${stamp(when)}${early ? ", before this assignment" : ""}` : undefined}
        />
        <Tile label="Score" tone={tone} value={a.score != null ? `${a.score}%` : "Pending"} />
        <Tile label="Time spent" value={formatDuration(a.time_spent_seconds)} />
        <Tile label="Tab switches" tone={a.tab_switch_count > 0 ? "amber" : null} value={a.tab_switch_count || 0} />
        <Tile label="Left the window" tone={a.window_blur_count > 0 ? "amber" : null} value={a.window_blur_count || 0} />
        <Tile label="Recording" tone={video === "ready" ? "blue" : null} value={RECORDINGS[video] || sentence(video)} />
      </div>

      {result.net_wpm !== undefined && (
        <section className="space-y-2.5">
          <Heading>Typing</Heading>
          <div className="grid grid-cols-2 gap-[7px] sm:grid-cols-4">
            <Tile label="Speed" value={`${result.net_wpm} WPM`} note={`Target ${result.target_wpm}, ${result.gross_wpm ?? result.net_wpm} before errors`} />
            <Tile label="Accuracy" value={`${result.accuracy_percent}%`} note={`At least ${result.min_accuracy_percent}%`} />
            <Tile label="Correct words" value={result.correct_words ?? 0} note={`of ${result.total_words_typed ?? 0} typed`} />
            <Tile label="Typing pattern" tone={result.is_flagged ? "red" : "green"} value={result.is_flagged ? "Unusual" : "Normal"} />
          </div>
        </section>
      )}

      <GroupScores breakdown={result.category_breakdown} />
      <Answers items={result.item_diagnostics} />

      <section className="space-y-2.5">
        <Heading count={a.logs?.length || 0}>Alerts during the test</Heading>
        {!a.logs?.length ? (
          <p className="text-[12.5px] text-muted">Nothing was recorded during this attempt</p>
        ) : (
          <div className="divide-y divide-line-faint rounded-xl border border-line">
            {a.logs.map((log) => {
              const details = Object.entries(log.details || {});
              return (
                <div key={log.id} className="flex items-center gap-2.5 px-3.5 py-2 text-[12.5px]">
                  <i className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#F2A51F]" />
                  <span className="shrink-0 font-semibold text-ink">{EVENTS[log.event_type] || sentence(log.event_type)}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">
                    {details.map(([key, value]) => `${sentence(key)}: ${typeof value === "object" ? JSON.stringify(value) : value}`).join(", ")}
                  </span>
                  <span className="shrink-0 text-muted">{log.event_time ? format(new Date(log.event_time), "d MMM, h:mm:ss a") : ""}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/** Every attempt of one person at one test. */
export function ScorecardDialog({ enrollmentId, statusBadge, onPlay, onClose }) {
  const [picked, setPicked] = useState(null);
  const { data: card, isLoading } = useQuery({
    queryKey: ["scorecard", enrollmentId],
    queryFn: () => assessmentApi.getScorecard(enrollmentId),
    staleTime: 20_000,
  });
  const attempts = card?.attempts || [];
  const attempt = attempts.find((a) => a.id === picked) || attempts[0];
  const facts = card && [
    card.assessment_title,
    card.cluster_name,
    card.best_score != null && `best score ${card.best_score}%`,
    card.passing_score != null && `${card.passing_score}% to pass`,
  ];

  return (
    <Modal isOpen onClose={onClose} size="4xl">
      <DialogHeader
        icon={FileText}
        title={formatDisplayName(card?.employee_name) || "Scorecard"}
        badge={card?.status && statusBadge(card)}
        subtitle={facts ? facts.filter(Boolean).join(", ") : ""}
        onClose={onClose}
      />
      <Modal.Body className="space-y-4">
        {isLoading ? (
          <div className="grid place-items-center py-12">
            <LoadingSpinner size="md" text="Loading the scorecard" />
          </div>
        ) : !attempt ? (
          <EmptyState icon={FileText} title="No attempts yet" description="The score and answers show here once the test is taken" />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented
                accent
                label="Attempts"
                value={attempt.id}
                onChange={setPicked}
                items={attempts.map((a) => ({ key: a.id, label: `Attempt ${a.attempt_number}`, count: a.score != null ? `${a.score}%` : undefined }))}
              />
              {attempt.recording_status === "ready" && (
                <Button
                  variant="outline"
                  onClick={() =>
                    onPlay({
                      attemptId: attempt.id,
                      candidateName: card.employee_name,
                      assessmentTitle: card.assessment_title,
                      attemptNumber: attempt.attempt_number,
                    })
                  }
                >
                  <Video className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                  Watch recording
                </Button>
              )}
            </div>
            <Attempt key={attempt.id} attempt={attempt} assignedAt={card.assignment_created_at} />
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

