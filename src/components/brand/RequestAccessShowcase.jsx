/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import Logo from "../ui/Logo";
import requestImg from "../../assets/login/steps/request.webp";
import requestSentImg from "../../assets/login/steps/request-sent.webp";
import approvalImg from "../../assets/login/steps/approval.webp";
import approvalDoneImg from "../../assets/login/steps/approval-done.webp";
import passwordImg from "../../assets/login/steps/password.webp";
import passwordDoneImg from "../../assets/login/steps/password-done.webp";
import dashboardImg from "../../assets/login/employee.webp";

// Sizes are the design's pixels. The design is drawn at 1920 wide and shown at 80%,
// and --u (set by the page) makes it follow the window.
const px = (n) => `calc(${(n * 0.8).toFixed(2)} * var(--u))`;
const EASE = "cubic-bezier(.2,.8,.3,1)";
const up = (delay = 0) => `step-up .45s ${EASE} ${delay}s both`;
const pop = (delay) => `step-pop .45s ${EASE} ${delay}s both`;

const ICONS = {
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4z",
  ok: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 12l3 3 5-6",
  mail: "M3 5h18v14H3zM3 7l9 7 9-7",
  lock: "M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11",
  day: "M4 5h16v16H4zM8 2v5M16 2v5M8 14l3 3 5-5",
  check: "M5 12l5 5 9-10",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
};

const Glyph = ({ name, size, style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ width: px(size), height: px(size), flex: "none", ...style }}
  >
    <path d={ICONS[name]} />
  </svg>
);

const STEPS = [
  {
    short: "Request",
    icon: "send",
    wiggle: "step-icon-send",
    title: "Send your email",
    text: "Your request goes to an admin.",
    screen: {
      ratio: "1270 / 616",
      before: requestImg,
      after: requestSentImg,
      alt: "The Request access page with an email filled in",
      swapAt: 1.5,
      cursor: { left: "26%", top: "73%", travel: 0.9, clickAt: 1.3 },
    },
    toast: { icon: "send", title: "Request sent", text: "An admin can see it now", at: 1.9 },
  },
  {
    short: "Approval",
    icon: "ok",
    wiggle: "step-icon-ok",
    title: "An admin approves you",
    text: "You do not need to do anything here.",
    screen: {
      ratio: "1364 / 662",
      before: approvalImg,
      after: approvalDoneImg,
      alt: "The admin Signup Requests page. The admin approves Anya Mehta",
      swapAt: 1.7,
      cursor: { left: "83.7%", top: "45%", travel: 1.1, clickAt: 1.5 },
    },
    toast: { icon: "mail", title: "Approved", text: "Login details sent by email", at: 2.1 },
  },
  {
    short: "Email",
    icon: "mail",
    wiggle: "step-icon-bounce",
    title: "Get your login by email",
    text: "It has a temporary password. Use it to sign in once.",
  },
  {
    short: "New password",
    icon: "lock",
    wiggle: "step-icon-lock",
    title: "Create your own password",
    text: "You must do this right after your first sign in.",
    screen: {
      ratio: "1190 / 577",
      before: passwordImg,
      after: passwordDoneImg,
      alt: "The Create your own password page shown after the first sign in",
      swapAt: 0.9,
      cursor: { left: "28%", top: "92%", travel: 1.7, clickAt: 2.1 },
    },
    toast: { icon: "ok", title: "Password changed", text: "The temporary one stops working", at: 2.5 },
  },
  {
    short: "Start",
    icon: "day",
    wiggle: "step-icon-bounce",
    title: "Start working",
    text: "See your projects, leaves and badges.",
    toast: { icon: "check", title: "Welcome to Autonex", text: "Your dashboard is ready", at: 0.7 },
  },
];
const LAST = STEPS.length - 1;

const FRAME = {
  position: "absolute",
  overflow: "hidden",
  border: "1px solid #BCD3CA",
  borderBottom: 0,
  borderRadius: `${px(16)} ${px(16)} 0 0`,
  animation: up(),
};
const COVER = { position: "absolute", inset: 0, width: "100%", height: "100%" };

/** A page picture; a cursor moves in, clicks, and the picture changes to the result. */
function Screen({ ratio, before, after, alt, swapAt, cursor }) {
  return (
    <div style={{ ...FRAME, inset: `${px(18)} ${px(22)} 0`, background: "#FBFBFD" }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: ratio }}>
        <img src={before} alt={alt} style={COVER} />
        <img src={after} alt="" style={{ ...COVER, animation: `step-show .3s ease ${swapAt}s both` }} />
        <span aria-hidden="true" style={{ position: "absolute", left: cursor.left, top: cursor.top }}>
          <i
            style={{
              position: "absolute",
              left: px(-22),
              top: px(-22),
              width: px(44),
              height: px(44),
              borderRadius: 99,
              background: "rgba(242,175,46,.75)",
              animation: `step-ring .6s ease-out ${cursor.clickAt}s both`,
            }}
          />
          <svg
            viewBox="0 0 24 24"
            fill="#0D1230"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinejoin="round"
            style={{
              position: "absolute",
              left: px(-4),
              top: px(-2),
              width: px(30),
              height: px(30),
              maxWidth: "none",
              animation: `step-cursor ${cursor.travel}s ${EASE} .4s both`,
            }}
          >
            <path d="M4 2l15 11.500-7 .8 4 7.200-3 1.500-3.800-7.300L4 20z" />
          </svg>
        </span>
      </div>
    </div>
  );
}

function Toast({ icon, title, text, at }) {
  return (
    <div
      style={{
        position: "absolute",
        right: px(44),
        bottom: px(24),
        maxWidth: px(400),
        padding: `${px(13)} ${px(20)} ${px(13)} ${px(14)}`,
        gap: px(13),
        borderRadius: px(15),
        boxShadow: "0 11px 27px rgba(10,60,47,.24)",
        animation: up(at),
      }}
      className="flex items-center border border-[#9BD3BE] bg-white"
    >
      <span
        style={{ width: px(38), height: px(38), animation: pop(at + 0.2) }}
        className="grid shrink-0 place-items-center rounded-full bg-[#0B7D62] text-white"
      >
        <Glyph name={icon} size={21} />
      </span>
      <div>
        <strong className="block font-bold" style={{ fontSize: px(17) }}>
          {title}
        </strong>
        <span className="block text-muted" style={{ fontSize: px(15) }}>
          {text}
        </span>
      </div>
    </div>
  );
}

function EmailCard() {
  const row = { padding: `${px(11)} ${px(14)}`, borderRadius: px(10), fontSize: px(15) };
  return (
    <div
      style={{
        width: `min(${px(480)}, 88%)`,
        borderRadius: px(16),
        boxShadow: "0 11px 27px rgba(10,60,47,.14)",
        animation: up(),
      }}
      className="overflow-hidden border border-[#BCD3CA] bg-white"
    >
      <div
        style={{ padding: `${px(11)} ${px(16)}`, gap: px(7) }}
        className="flex items-center border-b border-[#DDE8E3] bg-[#F6FAF8]"
      >
        {["#E58A98", "#F2C46B", "#6CBFA4"].map((c) => (
          <i key={c} className="rounded-full" style={{ width: px(10), height: px(10), background: c }} />
        ))}
        <span className="font-semibold text-muted" style={{ marginLeft: px(8), fontSize: px(14) }}>
          Inbox
        </span>
      </div>
      <div style={{ padding: `${px(20)} ${px(22)}`, gap: px(13) }} className="flex flex-col">
        <div className="flex items-center" style={{ gap: px(14) }}>
          <span className="grid shrink-0 [&>svg]:h-full [&>svg]:w-full" style={{ width: px(46), height: px(46) }}>
            <Logo />
          </span>
          <div>
            <strong className="block font-bold" style={{ fontSize: px(19) }}>
              Your Autonex login details
            </strong>
            <span className="block text-muted" style={{ fontSize: px(15) }}>
              Change this password at your first sign in
            </span>
          </div>
        </div>
        {[
          ["Email", "anya.mehta@example.com", 0.8],
          ["Temporary password", "Example-4821", 1],
        ].map(([label, value, at]) => (
          <div key={label} style={{ ...row, animation: up(at) }} className="flex justify-between gap-2.5 bg-[#F1F7F4]">
            <span className="text-muted">{label}</span>
            <strong className="truncate font-bold">{value}</strong>
          </div>
        ))}
        <div
          style={{ height: px(46), borderRadius: px(11), fontSize: px(16), animation: "step-press .35s ease 1.6s both" }}
          className="grid place-items-center bg-[#0B7D62] font-bold text-white"
        >
          Sign in
        </div>
      </div>
    </div>
  );
}

const DashboardShot = () => (
  <div style={{ ...FRAME, inset: `${px(22)} ${px(26)} 0`, background: "#fff" }}>
    <img
      src={dashboardImg}
      alt="The employee dashboard with profile, leaves and badges"
      style={{ position: "absolute", left: px(-196), top: px(-52), width: px(1220), maxWidth: "none", height: "auto" }}
    />
  </div>
);

/** `onFinish` runs from the last step's button, to bring the person back to the form. */
export default function RequestAccessShowcase({ onFinish }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  // Load the later pictures early, so each step starts moving at once.
  useEffect(() => {
    [approvalImg, approvalDoneImg, passwordImg, passwordDoneImg, dashboardImg].forEach((src) => {
      new Image().src = src;
    });
  }, []);

  const next = () => {
    if (step < LAST) return setStep(step + 1);
    setStep(0);
    onFinish?.();
  };
  const nextLabel = step < LAST ? "Next" : "Enter my email";
  const arrow = { width: px(52), height: px(52), borderRadius: px(15) };

  return (
    <section
      aria-label="Five steps to your workspace"
      style={{ animationDelay: ".22s" }}
      className="m-[calc(11*var(--u))] hidden min-w-0 flex-[1.25_1_512px] animate-rise flex-col overflow-hidden rounded-[calc(22*var(--u))] bg-[#0A5F4B] py-[calc(20*var(--u))] text-white lg:flex"
    >
      <div className="m-auto w-full px-[clamp(20px,3.35vw,64px)]" style={{ maxWidth: "calc(688 * var(--u) + 2 * clamp(20px, 3.35vw, 64px))" }}>
        <h2 className="text-balance font-bold leading-[1.12] tracking-[-0.035em]" style={{ fontSize: px(46) }}>
          Five steps to your workspace.
        </h2>
        <p className="leading-normal" style={{ marginTop: px(13), fontSize: px(18) }}>
          Use the arrows to see what happens after you ask.
        </p>

        <div className="grid grid-cols-5" style={{ marginTop: px(28) }}>
          {STEPS.map((s, i) => {
            const done = i < step;
            const on = i === step;
            return (
              <button
                key={s.short}
                type="button"
                onClick={() => setStep(i)}
                aria-current={on ? "step" : undefined}
                style={{ gap: px(10), fontSize: px(15) }}
                className={`relative flex min-w-0 flex-col items-center px-1 ${on ? "font-bold" : "font-medium"}`}
              >
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute overflow-hidden rounded-full bg-[#3B8572]"
                    style={{ top: px(26), right: `calc(50% + ${px(36)})`, width: `calc(100% - ${px(72)})`, height: px(4) }}
                  >
                    <i
                      className="block h-full origin-left bg-white transition-transform duration-[450ms] ease-[ease]"
                      style={{ transform: `scaleX(${i <= step ? 1 : 0})` }}
                    />
                  </span>
                )}
                <span
                  style={{
                    width: px(56),
                    height: px(56),
                    border: `${px(2)} solid ${i <= step ? "#fff" : "#8FBFB1"}`,
                    background: on ? "#fff" : done ? "#CDEBE0" : "#0A5F4B",
                    color: i <= step ? "#075A44" : "#fff",
                    boxShadow: `0 0 0 ${on ? px(7) : "0px"} rgba(255,255,255,.22)`,
                    transition: "background .3s, color .3s, box-shadow .3s",
                  }}
                  className="grid place-items-center rounded-full"
                >
                  <Glyph
                    name={done ? "check" : s.icon}
                    size={25}
                    style={on ? { animation: `${s.wiggle} 1.1s ease-in-out 4` } : undefined}
                  />
                </span>
                <span className="whitespace-nowrap">{s.short}</span>
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden bg-white text-ink" style={{ marginTop: px(26), borderRadius: px(22) }}>
          <div className="relative overflow-hidden bg-[#E6F3EE]" style={{ height: px(390) }}>
            <div
              key={step}
              className="absolute inset-0 grid place-items-center"
              style={{ animation: `step-in .35s ${EASE} both` }}
            >
              {current.screen && <Screen {...current.screen} />}
              {step === 2 && <EmailCard />}
              {step === LAST && <DashboardShot />}
              {current.toast && <Toast {...current.toast} />}
            </div>
          </div>
          <div
            className="flex items-center justify-between border-t border-[#D3E3DC]"
            style={{ padding: `${px(20)} ${px(24)}`, gap: px(16) }}
          >
            <div aria-live="polite" className="min-w-0 flex-1">
              <span className="block font-bold text-[#08664F]" style={{ fontSize: px(14) }}>
                Step {step + 1} of {STEPS.length}
              </span>
              <strong className="block font-bold tracking-[-.02em]" style={{ fontSize: px(21) }}>
                {current.title}
              </strong>
              <span className="block text-muted" style={{ fontSize: px(16) }}>
                {current.text}
              </span>
            </div>
            <div className="flex shrink-0" style={{ gap: px(10) }}>
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                disabled={step === 0}
                aria-label="Back"
                title="Back"
                style={arrow}
                className="grid place-items-center border border-line bg-white text-ink transition hover:bg-surface-head active:scale-95 disabled:cursor-default disabled:text-[#5D657F] disabled:hover:bg-white disabled:active:scale-100"
              >
                <Glyph name="back" size={22} />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label={nextLabel}
                title={nextLabel}
                style={arrow}
                className="grid place-items-center bg-[#0B7D62] text-white transition hover:bg-[#08664F] active:scale-95"
              >
                <Glyph name={step < LAST ? "next" : "mail"} size={22} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
