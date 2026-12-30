/* eslint-disable react/prop-types */
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Glyph } from "../employee/dashParts";
import AnswerCards from "./AnswerCards";
import ConfirmationCard from "./ConfirmationCard";
import "./ChatMarkdown.css";

const LOOKING_UP = {
  get_leave_balance: "Checking your leave balance",
  get_my_leaves: "Checking your leave history",
  get_wfh_usage: "Checking your work from home days",
  get_my_projects: "Finding your projects",
  get_holidays: "Looking at the holiday calendar",
  plan_leave: "Looking for the best dates",
  search_policy: "Reading the company policies",
  apply_leave: "Preparing your leave request",
  apply_wfh: "Preparing your work from home request",
  cancel_leave: "Preparing the cancellation",
};

/** Two sparkles on the blue and violet tile. */
export function AssistantMark({ size, glyph, className = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center bg-[linear-gradient(145deg,#5468F2,#7A45E8)] text-white ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="currentColor">
        <path d="M10 3.500l1.900 5.100 5.100 1.900-5.100 1.900L10 17.500l-1.900-5.100L3 10.500l5.100-1.900z" />
        <path d="M18 13.500l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z" />
      </svg>
    </span>
  );
}

const Step = ({ done, children }) => (
  <span className="chat-step flex items-center gap-2 text-[12px] text-ink-soft">
    {done ? (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#0B7D62" />
        <path d="M7.500 12.300l3 3 6-6.500" stroke="#fff" strokeWidth="2.600" />
      </svg>
    ) : (
      <svg className="chat-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="#D5DAF3" />
        <path d="M12 3a9 9 0 0 1 9 9" stroke="#3442D9" />
      </svg>
    )}
    {children}
  </span>
);

/** Closes bold text that is still being written, so its ** never shows. */
const tidy = (text, unfinished) => (unfinished && text.split("**").length % 2 === 0 ? `${text.trimEnd()}**` : text);

const HAS_TABLE = /^\s*\|.+\|/m;

/**
 * message: { role: "user" | "model", content, isStreaming, steps, results, action, outcome }
 * `steps` are the tools being used: [{ tool, done }]. `action` waits for a yes or no.
 */
export default function ChatMessage({ message, onConfirm, onCancel, confirming }) {
  const { role, content, isStreaming, steps = [], results = [], action, outcome } = message;
  if (role === "user") {
    return (
      <div className="chat-bubble max-w-[82%] self-end whitespace-pre-wrap break-words rounded-[14.4px] rounded-br-[4px] bg-[linear-gradient(120deg,#3442D9,#6A42DE)] px-[12.8px] py-[8.8px] text-[12.8px] leading-[1.45] text-white">
        {content}
      </div>
    );
  }
  const waiting = isStreaming && !content;
  return (
    <div className="flex items-start gap-[8.8px]">
      <AssistantMark size={27.2} glyph={15.2} className="rounded-[8.8px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-[9.6px] pt-[3.2px]">
        {waiting && (
          <div role="status" aria-label="Thinking" className="flex flex-col gap-[7.2px] py-1">
            <Step done={steps.length > 0}>Reading your question</Step>
            {steps.map((s) => (
              <Step key={s.tool} done={s.done}>{LOOKING_UP[s.tool] || "Looking it up"}</Step>
            ))}
            {steps.length > 0 && steps.every((s) => s.done) && <Step>Writing the answer</Step>}
          </div>
        )}
        {content && (
          <div className="flex items-start gap-2">
            {outcome && (
              <Glyph
                name={outcome === "ok" ? "checkCircle" : "alert"}
                size={16}
                className={`mt-[1.6px] ${outcome === "ok" ? "text-[#0B7D62]" : "text-[#D12F49]"}`}
              />
            )}
            <div className="chat-markdown min-w-0 flex-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{tidy(content, isStreaming)}</ReactMarkdown>
            </div>
          </div>
        )}
        {/* An answer that already lists the numbers in a table needs no card. */}
        {!isStreaming && !action && !HAS_TABLE.test(content) && <AnswerCards results={results} />}
        {action && (
          <ConfirmationCard
            action={action.action}
            details={action.details}
            onConfirm={onConfirm}
            onCancel={onCancel}
            isLoading={confirming}
          />
        )}
      </div>
    </div>
  );
}
