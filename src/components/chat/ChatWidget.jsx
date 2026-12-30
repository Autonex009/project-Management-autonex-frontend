import { useCallback, useEffect, useRef, useState } from "react";
import { Glyph, SOFT } from "../employee/dashParts";
import { cancelLeave, confirmLeave, confirmWFH, streamChat } from "../../services/chatApi";
import { formatDisplayName } from "../../utils/displayName";
import { hasCard } from "./AnswerCards";
import ChatMessage, { AssistantMark } from "./ChatMessage";
import { vanishText } from "./vanishText";

const QUESTIONS = [
  { text: "How many leaves do I have?", short: "My leave", icon: "cal", tone: "brand" },
  { text: "Can I work from home this Friday?", short: "WFH this Friday", icon: "home", tone: "violet" },
  { text: "What projects am I working on?", short: "My projects", icon: "folder", tone: "green" },
  { text: "When is the next holiday?", short: "Next holiday", icon: "flag", tone: "red" },
  { text: "Plan 5 days off in August", short: "Plan time off", icon: "spark", tone: "amber" },
  { text: "What is the leave policy?", short: "Leave policy", icon: "doc", tone: "blue" },
];
const HINTS = [QUESTIONS[0], QUESTIONS[3], QUESTIONS[4], QUESTIONS[5]].map((q) => q.text);
const NO_ANSWER = "I could not get an answer. Please try again.";

const SEND = { apply_leave: confirmLeave, apply_wfh: confirmWFH, cancel_leave: (d) => cancelLeave(d.leave_id) };

const HEAD_BUTTON =
  "grid h-[33.6px] w-[33.6px] shrink-0 place-items-center rounded-[9.6px] border border-line bg-white text-ink transition-colors hover:bg-surface-head";

let lastId = 0;
const newId = () => (lastId += 1);

function firstName() {
  try {
    return formatDisplayName(JSON.parse(localStorage.getItem("user") || "{}").name).split(" ")[0];
  } catch {
    return "";
  }
}

/** Moves the soft light on a question card to the pointer. */
const followPointer = (e) => {
  const card = e.target.closest(".chat-spot");
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--spot-x", `${e.clientX - box.left}px`);
  card.style.setProperty("--spot-y", `${e.clientY - box.top}px`);
};

/** Autonex AI: opens from the header's "Ask AI" button, in every portal. */
export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [vanishing, setVanishing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const conversation = useRef(null);
  // Goes up with every new chat, so a late answer cannot land in the next one.
  const chat = useRef(0);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const canvasRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    const open = () => {
      openerRef.current = document.activeElement;
      setIsOpen(true);
    };
    window.addEventListener("open-chat-widget", open);
    return () => window.removeEventListener("open-chat-widget", open);
  }, []);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const list = listRef.current;
    if (list && messages.length) list.scrollTop = list.scrollHeight;
  }, [messages, isOpen]);

  const close = () => {
    setIsOpen(false);
    openerRef.current?.focus?.();
  };

  const update = useCallback(
    (id, change) => setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...change(m) } : m))),
    [],
  );

  const ask = async (question) => {
    const text = question.trim();
    if (!text || isLoading || confirming) return;
    const thisChat = chat.current;
    const id = newId();
    let problem = null;
    setIsLoading(true);
    setMessages((all) => [
      // An open yes or no is dropped once something else is asked.
      ...all.map((m) => (m.action ? { ...m, action: null } : m)),
      { id: newId(), role: "user", content: text },
      { id, role: "model", content: "", isStreaming: true, steps: [], results: [] },
    ]);

    const onEvent = (event) => {
      if (chat.current !== thisChat) return;
      if (event.type === "token") {
        update(id, (m) => ({ content: m.content + event.content }));
      } else if (event.type === "tool_call") {
        update(id, (m) => ({
          steps: [...m.steps.filter((s) => s.tool !== event.tool), { tool: event.tool, done: false }],
        }));
      } else if (event.type === "tool_result") {
        update(id, (m) => ({
          steps: m.steps.map((s) => (s.tool === event.tool ? { ...s, done: true } : s)),
          results: hasCard(event.tool)
            ? [...m.results.filter((r) => r.tool !== event.tool), { tool: event.tool, data: event.data }]
            : m.results,
        }));
      } else if (event.type === "action_confirm") {
        update(id, () => ({ action: { action: event.action, details: event.details } }));
      } else if (event.type === "meta" && event.conversation_id) {
        conversation.current = event.conversation_id;
      } else if (event.type === "error") {
        problem = event.detail || NO_ANSWER;
      }
    };
    try {
      await streamChat(text, conversation.current, onEvent);
    } catch {
      problem = NO_ANSWER;
    }
    if (chat.current !== thisChat) return;
    update(id, (m) => {
      if (problem) return { isStreaming: false, content: m.content || problem, outcome: m.content ? undefined : "bad" };
      return { isStreaming: false, content: m.content || (m.action ? "Please check this first." : NO_ANSWER) };
    });
    setIsLoading(false);
  };

  const send = () => {
    const text = input.trim();
    if (!text || isLoading || confirming) return;
    setVanishing(true);
    vanishText(canvasRef.current, text, () => setVanishing(false));
    setInput("");
    ask(text);
  };

  const say = (content, outcome) => setMessages((all) => [...all, { id: newId(), role: "model", content, outcome }]);

  const confirm = async ({ id, action }) => {
    const thisChat = chat.current;
    setConfirming(true);
    let result;
    try {
      result = await SEND[action.action](action.details);
    } catch {
      result = {};
    }
    setConfirming(false);
    if (chat.current !== thisChat) return;
    const reason = typeof result.detail === "string" ? result.detail : result.message;
    // The card stays after a failure, so it can be tried again.
    if (result.success) update(id, () => ({ action: null }));
    say(reason || (result.success ? "Done." : "That did not go through. Please try again."), result.success ? "ok" : "bad");
  };

  const decline = ({ id }) => {
    update(id, () => ({ action: null }));
    say("Okay, nothing was sent. Anything else?");
  };

  const startAgain = () => {
    chat.current += 1;
    conversation.current = null;
    setMessages([]);
    setIsLoading(false);
    inputRef.current?.focus();
  };

  if (!isOpen) return null;

  const name = firstName();
  const asked = new Set(messages.map((m) => m.content));
  const next = QUESTIONS.filter((q) => !asked.has(q.text)).slice(0, 2);
  const ready = Boolean(input.trim()) && !isLoading && !confirming;

  return (
    <aside
      role="dialog"
      aria-label="Autonex AI"
      onKeyDown={(e) => e.key === "Escape" && close()}
      className="chat-panel fixed right-3 top-[60px] z-50 flex h-[669px] max-h-[calc(100dvh-72px)] w-[384px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[19.2px] border border-line bg-[#FBFBFF] text-ink shadow-[0_22px_56px_rgba(13,18,48,.34)] sm:right-[17.6px]"
    >
      <div className="chat-aurora" aria-hidden="true" />

      <div className="relative z-[2] flex items-center gap-[10.4px] border-b border-[#DDE1F3] bg-white/60 px-[14.4px] py-3">
        <AssistantMark size={36.8} glyph={20} className="rounded-[11.2px]" />
        <div className="min-w-0 flex-1 leading-[1.35]">
          <h2 className="text-[15.2px] font-bold tracking-[-.03em]">Autonex AI</h2>
          <span className="text-[12px] text-muted">Your work assistant</span>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={startAgain} aria-label="Start again" title="Start again" className={HEAD_BUTTON}>
            <Glyph name="retry" size={14.4} />
          </button>
        )}
        <button type="button" onClick={close} aria-label="Close" title="Close" className={HEAD_BUTTON}>
          <Glyph name="x" size={14.4} />
        </button>
      </div>

      <div ref={listRef} aria-live="polite" className="chat-fade relative z-[1] flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-[17.6px]">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col gap-[17.6px]">
            <div>
              <h3 className="text-[24px] font-bold leading-[1.2] tracking-[-.04em]">
                Hi{" "}
                <span className="bg-[linear-gradient(110deg,#3442D9,#7A45E8)] bg-clip-text pr-[.04em] text-transparent">
                  {name || "there"}
                </span>
                ,
                <br />
                how can I help?
              </h3>
              <p className="mt-[7.2px] text-[12.8px] text-muted">Ask about leave, projects or policies.</p>
            </div>
            <div onPointerMove={followPointer} className="grid grid-cols-2 gap-2">
              {QUESTIONS.map((q) => (
                <button
                  key={q.text}
                  type="button"
                  onClick={() => ask(q.text)}
                  className="chat-spot relative flex min-h-[102px] flex-col items-start justify-between gap-[11.2px] overflow-hidden rounded-[14.4px] border border-line bg-white/90 p-[11.2px] text-left text-[12.8px] font-semibold leading-[1.35]"
                >
                  <span className={`relative grid h-[33.6px] w-[33.6px] place-items-center rounded-[9.6px] ${SOFT[q.tone]}`}>
                    <Glyph name={q.icon} />
                  </span>
                  <span className="relative">{q.text}</span>
                  <svg
                    className="chat-spot-arrow absolute right-[11.2px] top-3 text-brand-dark"
                    width="14.4"
                    height="14.4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17L17 7M9 7h8v8" />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[14.4px]">
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                onConfirm={() => confirm(m)}
                onCancel={() => decline(m)}
                confirming={confirming}
              />
            ))}
          </div>
        )}
      </div>

      {messages.length > 0 && !isLoading && next.length > 0 && (
        <div className="relative z-[1] flex flex-wrap gap-[6.4px] px-[12.8px] pb-[9.6px] pt-[6.4px]">
          {next.map((q) => (
            <button
              key={q.text}
              type="button"
              onClick={() => ask(q.text)}
              title={q.text}
              className="chat-ring flex h-8 items-center gap-[6.4px] whitespace-nowrap rounded-full px-[11.2px] text-[12px] font-semibold text-brand-dark"
            >
              <Glyph name={q.icon} size={12.8} />
              {q.short}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="relative z-[1] border-t border-[#DDE1F3] bg-white/80 px-[12.8px] pb-[9.6px] pt-[11.2px]"
      >
        <div className="chat-ring chat-ring-on flex items-center gap-[7.2px] rounded-full py-1 pl-[13.6px] pr-1 shadow-[0_5px_14px_-6px_rgba(39,51,194,.3)]">
          <div className="relative h-[36.8px] min-w-0 flex-1">
            <input
              ref={inputRef}
              aria-label="Ask a question"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="h-full w-full border-0 bg-transparent p-0 text-[13.6px] text-ink outline-none focus:ring-0"
            />
            {!input && !vanishing && (
              <div className="chat-hints pointer-events-none absolute inset-0 text-[13.6px] text-[#5D657F]" aria-hidden="true">
                {HINTS.map((hint) => (
                  <span key={hint}>{hint}</span>
                ))}
              </div>
            )}
            <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
          </div>
          <button
            type="submit"
            disabled={!ready}
            aria-label="Send"
            className={`grid h-[36.8px] w-[36.8px] shrink-0 place-items-center rounded-full transition-colors ${
              ready ? "bg-brand text-white hover:bg-brand-dark" : "bg-[#E4E7F2] text-muted"
            }`}
          >
            <Glyph name="send" />
          </button>
        </div>
        <p className="mt-[7.2px] text-center text-[11.2px] text-muted">Answers can be wrong. Check before you apply.</p>
      </form>
    </aside>
  );
}
