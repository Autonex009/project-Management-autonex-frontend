/* eslint-disable react/prop-types */
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock, Eye, Keyboard, ListChecks, Play, RefreshCw, ShieldAlert, ShieldCheck, Target, X, XCircle } from "lucide-react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { PreviewCameraMonitor } from "./CameraMonitorCard";
import { ExamBanner, ExamHeader, ExamScreen, FactTiles, GroupBars, ResultHead, RuleList, TypingSheet, formatClock } from "./ExamParts";
import ExamRoom from "./ExamRoom";
import { plural } from "./trainingStyles";

/**
 * "Preview as candidate".
 *
 * Walks through exactly what a candidate goes through, in the same three steps:
 *   1. instructions  2. the exam room (the shared <ExamRoom/>)  3. the result
 * filled from the saved blueprint with a fresh random draw. Never persists attempts and never
 * records video.
 */

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Builds a paper the way the server does when a candidate starts: draw `pick_count` questions at
 * random from every group, shuffle questions and options (when enabled) and remap the correct
 * answer to its new position.
 */
function drawPreviewPaper(test) {
  const cfg = test?.test_config || {};
  const cats = Array.isArray(cfg.categories) ? cfg.categories : [];
  const shuffleOptions = cfg.shuffle_options !== false;
  const shuffleQuestions = cfg.shuffle_questions !== false;

  const paper = [];
  cats.forEach((cat) => {
    const pool = Array.isArray(cat.questions) ? cat.questions : [];
    const pick = Math.min(pool.length, Math.max(1, Number(cat.pick_count || pool.length)));
    shuffled(pool)
      .slice(0, pick)
      .forEach((q) => {
        const options = Array.isArray(q.options) ? q.options : [];
        const identity = options.map((_, i) => i);
        const order = shuffleOptions ? shuffled(identity) : identity;
        paper.push({
          question_id: q.question_id,
          question: q.question,
          marks: Number(q.marks || 1),
          category_name: cat.name || "Questions",
          options: order.map((i) => options[i]),
          correct_index: order.indexOf(Number(q.correct_index || 0)),
        });
      });
  });
  return shuffleQuestions ? shuffled(paper) : paper;
}

function scorePaper(paper, answers, passingScore) {
  let earned = 0;
  let total = 0;
  let correct = 0;
  const bySection = new Map();
  paper.forEach((q) => {
    const marks = Number(q.marks || 1);
    const isRight = answers[q.question_id] === q.correct_index;
    total += marks;
    if (isRight) {
      earned += marks;
      correct += 1;
    }
    const s = bySection.get(q.category_name) || { name: q.category_name, correct: 0, count: 0 };
    s.count += 1;
    if (isRight) s.correct += 1;
    bySection.set(q.category_name, s);
  });
  const pct = total > 0 ? Math.round((earned / total) * 1000) / 10 : 0;
  const marked = passingScore != null && passingScore !== "";
  return {
    earned,
    total,
    correct,
    count: paper.length,
    pct,
    pass: marked ? pct >= Number(passingScore) : null,
    sections: [...bySection.values()],
  };
}

const SAVED_NOTE = (
  <Badge tone="brand" icon={Eye}>
    Preview, nothing is saved
  </Badge>
);
const hasPassMark = (test) => test?.passing_score != null && test.passing_score !== "";

function PreviewHeader({ test, onClose, ...props }) {
  return (
    <ExamHeader title={test?.title} badge={SAVED_NOTE} {...props}>
      <Button variant="outline" className="!min-h-[37px]" onClick={onClose}>
        <X className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        Exit preview
      </Button>
    </ExamHeader>
  );
}

function Intro({ test, paperSize, isTyping, requireCamera, maxTabs, onStart, onClose }) {
  const empty = !isTyping && paperSize === 0;
  return (
    <ExamScreen header={<PreviewHeader test={test} onClose={onClose} details="What a candidate sees, step by step" />}>
      <div className="space-y-5 p-5 sm:p-[29px]">
        <div>
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Before you begin</h2>
          {test?.description && <p className="mt-1 text-[13px] leading-normal text-muted">{test.description}</p>}
        </div>
        <FactTiles
          items={[
            { icon: Clock, value: `${test?.duration_minutes || 20} min`, label: "time limit", tone: "blue" },
            isTyping
              ? { icon: Keyboard, value: test?.test_config?.target_wpm || 40, label: "words a minute", tone: "brand" }
              : { icon: ListChecks, value: paperSize, label: "questions", tone: "brand" },
            { icon: Target, value: hasPassMark(test) ? `${test.passing_score}%` : "None", label: "to pass", tone: "green" },
            { icon: ShieldCheck, value: !maxTabs || maxTabs >= 99 ? "No limit" : maxTabs, label: "tab switches", tone: "red" },
          ]}
        />
        <RuleList
          rules={[
            { icon: ShieldAlert, text: "Stay on this tab. Switching tabs or leaving the window is recorded for candidates." },
            requireCamera && { icon: Camera, text: "Candidates must turn on their camera to start. In this preview it is optional." },
            isTyping
              ? { icon: Keyboard, text: "Pasting is blocked. Type the passage exactly as it is shown." }
              : { icon: ListChecks, text: "Answer in any order, and mark a question to come back to it later." },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-[29px]">
        <p className="text-[12.5px] text-[#A3142D]">{empty ? "No questions yet. Add some in Configure first." : ""}</p>
        <Button className="!min-h-10" disabled={empty} onClick={onStart}>
          <Play className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
          Start preview
        </Button>
      </div>
    </ExamScreen>
  );
}

function Result({ test, result, onRetry, onClose }) {
  const isMcq = result.type === "mcq";
  return (
    <ExamScreen width="max-w-[560px]" header={<PreviewHeader test={test} onClose={onClose} details="Result" />}>
      <ResultHead
        icon={result.pass === false ? XCircle : CheckCircle2}
        passed={result.pass}
        title={isMcq ? "Score" : "Speed"}
        value={isMcq ? `${result.pct}%` : `${result.wpm} WPM`}
        note={`${isMcq ? `${result.correct} of ${result.count} correct` : `${result.accuracy}% accuracy`}, ${formatClock(result.spent)} taken${
          isMcq && result.pass !== null ? `, ${test.passing_score}% to pass` : ""
        }`}
      />
      <div className="space-y-5 px-5 py-6 sm:px-[29px]">
        {isMcq && result.sections.length > 1 && (
          <GroupBars groups={result.sections.map((s) => ({ name: s.name, percent: (s.correct / s.count) * 100, label: `${s.correct}/${s.count}` }))} />
        )}
        <p className="text-center text-[12.5px] text-muted">Candidates see their score after they submit, but not which answers were right.</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-5 py-4 sm:px-[29px]">
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
          Try again
        </Button>
        <Button onClick={onClose}>Exit preview</Button>
      </div>
    </ExamScreen>
  );
}

function TypingRoom({ test, secondsLeft, banner, bannerTone, typedRef, onFinish, onClose }) {
  const [typed, setTyped] = useState("");
  const [pasted, setPasted] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F9] text-ink">
      <PreviewHeader test={test} onClose={onClose} details="Typing test" secondsLeft={secondsLeft} />
      <ExamBanner tone={bannerTone}>{banner || (pasted && "Pasting is blocked in typing tests.")}</ExamBanner>
      <TypingSheet
        passage={test?.test_config?.passage_text}
        targetWpm={test?.test_config?.target_wpm || 40}
        minAccuracy={test?.test_config?.min_accuracy_percent || 90}
        value={typed}
        onChange={(text) => {
          typedRef.current = text;
          setTyped(text);
        }}
        onPasteBlocked={() => setPasted(true)}
        onSubmit={() => onFinish(typed)}
      />
    </div>
  );
}

function PreviewFlow({ test, onClose }) {
  const isTyping = test?.test_type === "typing";
  const requireCamera = Boolean(test?.proctoring_config?.require_camera);
  const maxTabs = Number(test?.proctoring_config?.max_tab_switches || 0);
  const duration = Number(test?.duration_minutes || 20) * 60;

  const [stage, setStage] = useState("intro"); // intro | exam | result
  const [paper, setPaper] = useState(() => (isTyping ? [] : drawPreviewPaper(test)));
  const [answers, setAnswers] = useState({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(duration);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [proctorBanner, setProctorBanner] = useState("");
  const startedAt = useRef(Date.now());
  const cameraPromptActiveRef = useRef(false);
  const cameraPromptCooldownUntilRef = useRef(0);

  const typedRef = useRef("");
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const handleCameraPermissionPendingChange = useCallback((pending) => {
    cameraPromptActiveRef.current = Boolean(pending);
    if (!pending) {
      // Allow browser focus bounce after user clicks Allow/Block without triggering blur/tab warnings
      cameraPromptCooldownUntilRef.current = Date.now() + 800;
    }
  }, []);

  const isCameraPromptGrace = useCallback(
    () => cameraPromptActiveRef.current || Date.now() < cameraPromptCooldownUntilRef.current,
    []
  );

  const finishMcq = useCallback(() => {
    setConfirmOpen(false);
    setResult({
      type: "mcq",
      spent: Math.round((Date.now() - startedAt.current) / 1000),
      ...scorePaper(paper, answersRef.current, test?.passing_score),
    });
    setStage("result");
  }, [paper, test?.passing_score]);

  const finishTyping = useCallback(
    (typedText) => {
      const target = String(test?.test_config?.passage_text || "");
      const spent = Math.round((Date.now() - startedAt.current) / 1000);
      const mins = Math.max(0.1, spent / 60);
      const words = typedText.trim() ? typedText.trim().split(/\s+/).length : 0;
      const minLen = Math.min(target.length, typedText.length);
      let matches = 0;
      for (let i = 0; i < minLen; i += 1) if (target[i] === typedText[i]) matches += 1;
      const accuracy =
        target.length > 0 ? Math.round((matches / Math.max(target.length, typedText.length, 1)) * 100) : 0;
      const wpm = Math.round(words / mins);
      const targetWpm = Number(test?.test_config?.target_wpm || 0);
      const minAcc = Number(test?.test_config?.min_accuracy_percent || 0);
      setResult({ type: "typing", wpm, accuracy, spent, pass: wpm >= targetWpm && accuracy >= minAcc });
      setStage("result");
    },
    [test]
  );

  // Clock runs only while the exam room is open
  useEffect(() => {
    if (stage !== "exam") return undefined;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [stage]);

  useEffect(() => {
    if (stage === "exam" && secondsLeft === 0) {
      if (isTyping) finishTyping(typedRef.current);
      else finishMcq();
    }
  }, [stage, secondsLeft, isTyping, finishMcq, finishTyping]);

  // Simulate candidate tab-switch & focus-loss detection during exam preview (ignoring camera permission dialog)
  useEffect(() => {
    if (stage !== "exam") return undefined;
    const limitConfigured = maxTabs > 0 && maxTabs < 99;

    const onVisibility = () => {
      if (!document.hidden || isCameraPromptGrace()) return;
      setTabSwitches((prev) => {
        const next = prev + 1;
        setProctorBanner(
          limitConfigured && next > maxTabs
            ? `Tab switch ${next} of ${maxTabs} allowed. A candidate would be flagged.`
            : `Tab switch ${next}${limitConfigured ? ` of ${maxTabs} allowed` : ""}. This is recorded for candidates.`
        );
        return next;
      });
    };

    const onBlur = () => {
      if (document.hidden || isCameraPromptGrace()) return;
      setProctorBanner((prev) => prev || "You left the window. This is recorded for candidates.");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [stage, maxTabs, isCameraPromptGrace]);

  const start = () => {
    typedRef.current = "";
    startedAt.current = Date.now();
    setTabSwitches(0);
    setProctorBanner("");
    setSecondsLeft(duration);
    setStage("exam");
  };

  const retry = () => {
    setPaper(isTyping ? [] : drawPreviewPaper(test));
    setAnswers({});
    setActiveIndex(0);
    setResult(null);
    setTabSwitches(0);
    setProctorBanner("");
    setSecondsLeft(duration);
    setStage("intro");
  };

  // Sections appear in the order the author built the groups, not in shuffled draw order
  const blueprintSectionOrder = useMemo(
    () =>
      (Array.isArray(test?.test_config?.categories) ? test.test_config.categories : []).map(
        (c) => c.name || "Questions"
      ),
    [test]
  );
  if (stage === "intro") {
    return (
      <Intro
        test={test}
        paperSize={paper.length}
        isTyping={isTyping}
        requireCamera={requireCamera}
        maxTabs={maxTabs}
        onStart={start}
        onClose={onClose}
      />
    );
  }

  if (stage === "result" && result) {
    return <Result test={test} result={result} onRetry={retry} onClose={onClose} />;
  }

  const limitExceeded = maxTabs > 0 && maxTabs < 99 && tabSwitches > maxTabs;
  const bannerTone = limitExceeded ? "danger" : "warn";

  if (isTyping) {
    return (
      <TypingRoom
        test={test}
        secondsLeft={secondsLeft}
        banner={proctorBanner}
        bannerTone={bannerTone}
        typedRef={typedRef}
        onFinish={finishTyping}
        onClose={onClose}
      />
    );
  }

  const previewChips = [
    ...(requireCamera ? [{ icon: Camera, label: "Camera needed for candidates" }] : []),
    ...(tabSwitches > 0
      ? [
          {
            icon: ShieldAlert,
            label:
              maxTabs > 0 && maxTabs < 99
                ? `${tabSwitches} of ${maxTabs} tab switches`
                : plural(tabSwitches, "tab switch", "tab switches"),
            tone: limitExceeded ? "danger" : "warn",
          },
        ]
      : []),
  ];

  return (
    <>
      <ExamRoom
        title={test?.title}
        badge={SAVED_NOTE}
        chips={previewChips}
        questions={paper}
        sectionOrder={blueprintSectionOrder}
        answers={answers}
        onSelect={(qid, idx) => setAnswers((prev) => ({ ...prev, [qid]: idx }))}
        onClear={(qid) =>
          setAnswers((prev) => {
            const { [qid]: _removed, ...rest } = prev;
            return rest;
          })
        }
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
        secondsLeft={secondsLeft}
        onSubmit={() => setConfirmOpen(true)}
        banner={proctorBanner}
        bannerTone={bannerTone}
        onExit={onClose}
        rail={
          requireCamera ? (
            <PreviewCameraMonitor onPermissionPendingChange={handleCameraPermissionPendingChange} />
          ) : null
        }
      />
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={finishMcq}
        variant="info"
        title="Submit the preview?"
        message="This only scores your sample draw. Nothing is saved and no attempt is recorded."
        confirmText="Submit preview"
      />
    </>
  );
}

export default function ProctoredTestRoomModal({ test, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-[#F4F5F9]" role="dialog" aria-modal="true" aria-label="Preview as candidate">
      <PreviewFlow test={test} onClose={onClose} />
    </div>,
    document.body
  );
}
