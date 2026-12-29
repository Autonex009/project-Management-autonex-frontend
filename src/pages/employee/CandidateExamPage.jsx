import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Calendar, Camera, CheckCircle2, Clock, Keyboard, ListChecks, Play, RefreshCw, ShieldAlert, ShieldCheck, Video, XCircle } from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import { assessmentApi } from "../../services/api";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import ExamRoom from "../../components/training/ExamRoom";
import CameraMonitorCard from "../../components/training/CameraMonitorCard";
import { ExamBanner, ExamHeader, ExamScreen, FactTiles, GroupBars, ResultHead, RuleList, TypingSheet, formatClock } from "../../components/training/ExamParts";

export default function CandidateExamPage() {
  const { enrollmentId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submittedResult, setSubmittedResult] = useState(null);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [proctorWarning, setProctorWarning] = useState("");
  const [tabSwitches, setTabSwitches] = useState(0);

  // Webcam & MediaRecorder Refs
  const [cameraVerified, setCameraVerified] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoPreviewRef = useRef(null);
  const liveVideoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cameraPromptActiveRef = useRef(false);
  const cameraPromptCooldownUntilRef = useRef(0);

  const isCameraPromptGrace = useCallback(
    () => cameraPromptActiveRef.current || Date.now() < cameraPromptCooldownUntilRef.current,
    []
  );

  // Monotonic Autosave & Telemetry Refs
  const seqRef = useRef(0);
  const pendingEventsRef = useRef([]);
  const keystrokeCountRef = useRef(0);
  const answersRef = useRef({});
  const autoSubmittedRef = useRef(false);

  const numericId = Number(enrollmentId);

  const {
    data: scorecard,
    isLoading: scorecardLoading,
    error: scorecardError,
  } = useQuery({
    queryKey: ["scorecard", numericId],
    queryFn: () => assessmentApi.getScorecard(numericId),
    enabled: Number.isFinite(numericId) && numericId > 0,
    retry: false,
  });

  const { data: overview } = useQuery({
    queryKey: ["assessmentOverview", scorecard?.assessment_id],
    queryFn: () => assessmentApi.getOverview(scorecard.assessment_id),
    enabled: Boolean(scorecard?.assessment_id),
  });

  const requireCamera = Boolean(overview?.proctoring_config?.require_camera ?? false);
  const maxTabSwitches = Number(overview?.proctoring_config?.max_tab_switches ?? 3);

  const stopCameraAndRecorder = useCallback(() => {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      // ignore stop errors
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => () => stopCameraAndRecorder(), [stopCameraAndRecorder]);

  // Attach preview stream whenever cameraVerified or view transitions
  useEffect(() => {
    if (videoPreviewRef.current && streamRef.current) {
      videoPreviewRef.current.srcObject = streamRef.current;
    }
    if (liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
    }
  }, [cameraVerified, attempt]);

  const requestWebcam = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Browser does not support webcam capture in this context.");
      return false;
    }
    cameraPromptActiveRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 10, max: 15 },
          facingMode: "user",
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      setCameraVerified(true);
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          pendingEventsRef.current.push({ event_type: "camera_lost", details: { reason: "track_ended" } });
          setProctorWarning("Your camera stopped. This was recorded.");
        };
      });
      return true;
    } catch {
      setCameraError("Camera access was denied or no webcam was detected.");
      setCameraVerified(false);
      return false;
    } finally {
      cameraPromptActiveRef.current = false;
      cameraPromptCooldownUntilRef.current = Date.now() + 800;
    }
  };

  const startRecordingIfAvailable = () => {
    if (!streamRef.current || typeof MediaRecorder === "undefined") return;
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8"
      : "video/webm";
    try {
      const rec = new MediaRecorder(streamRef.current, { mimeType, videoBitsPerSecond: 200000 });
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.start(5000);
      recorderRef.current = rec;
    } catch {
      // Proceed even if MediaRecorder codec fails
    }
  };

  const flushAutosave = useCallback(
    async (explicitAnswers = null) => {
      if (!attempt?.id || submittedResult) return;
      seqRef.current += 1;
      const eventsBatch = pendingEventsRef.current.splice(0, 50);
      const ans = explicitAnswers ?? answersRef.current;
      try {
        await assessmentApi.autosaveDraft(attempt.id, {
          answers: ans,
          answers_seq: seqRef.current,
          events: eventsBatch.length > 0 ? eventsBatch : undefined,
        });
      } catch {
        // Re-queue unsent proctoring events on transient failure
        if (eventsBatch.length > 0) {
          pendingEventsRef.current.unshift(...eventsBatch);
        }
      }
    },
    [attempt?.id, submittedResult]
  );

  // Stop MediaRecorder cleanly and return a WebM Blob
  const captureFinalVideoBlob = () =>
    new Promise((resolve) => {
      const rec = recorderRef.current;
      if (!rec || rec.state === "inactive") {
        resolve(chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: "video/webm" }) : null);
        return;
      }
      rec.onstop = () => {
        const blob = chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: "video/webm" }) : null;
        resolve(blob);
      };
      try {
        rec.stop();
      } catch {
        resolve(null);
      }
    });

  const handleSubmitAttempt = useCallback(
    async (isAuto = false) => {
      if (!attempt?.id || submitting || submittedResult) return;
      setSubmitting(true);
      setConfirmSubmitOpen(false);
      setUploadStatusText("Finalizing responses...");

      try {
        let videoWarning = "";
        const videoBlob = await captureFinalVideoBlob();
        const eventsBatch = pendingEventsRef.current.splice(0, 50);
        const result = await assessmentApi.submitAttempt(attempt.id, {
          answers: answersRef.current,
          events: eventsBatch.length > 0 ? eventsBatch : undefined,
        });

        if (videoBlob && videoBlob.size > 0) {
          setUploadStatusText("Uploading proctoring video...");
          const controller = new AbortController();
          const uploadTimeout = setTimeout(() => controller.abort(), 60000);
          try {
            const { upload_url } = await assessmentApi.getRecordingUploadUrl(attempt.id);
            const isRelative = upload_url.startsWith("/");
            const putResp = await fetch(upload_url, {
              method: "PUT",
              headers: { "Content-Type": "video/webm" },
              credentials: isRelative ? "include" : "omit",
              body: videoBlob,
              signal: controller.signal,
            });
            if (putResp.ok) {
              await assessmentApi.finalizeRecording(attempt.id);
            } else {
              videoWarning = `The video upload was rejected (${putResp.status}).`;
              console.error("Proctoring upload rejected:", putResp.status);
            }
          } catch (vidErr) {
            videoWarning =
              vidErr?.name === "AbortError"
                ? "The video upload timed out due to a slow connection."
                : vidErr?.response?.data?.detail || "The video could not be uploaded.";
            console.error("Proctoring upload failed:", vidErr);
          } finally {
            clearTimeout(uploadTimeout);
          }
        }

        stopCameraAndRecorder();
        setSubmittedResult(result);
        queryClient.invalidateQueries({ queryKey: ["myEnrollments"] });
        queryClient.invalidateQueries({ queryKey: ["scorecard", numericId] });
        toast.success(isAuto ? "Time is up. Your test was submitted." : "Test submitted");
        if (videoWarning) {
          // Answers are safe; only the proctoring recording is missing. Say so instead of failing silently.
          toast.error(`Your answers were saved, but the proctoring video is missing. ${videoWarning}`, {
            duration: 9000,
          });
        }
      } catch (err) {
        toast.error(err?.response?.data?.detail || "Submission failed. Please retry immediately.");
      } finally {
        setSubmitting(false);
        setUploadStatusText("");
      }
    },
    [attempt?.id, numericId, queryClient, stopCameraAndRecorder, submittedResult, submitting]
  );

  // Server-anchored countdown timer
  useEffect(() => {
    if (!attempt?.expires_at || submittedResult) return;
    const expiryMs = new Date(attempt.expires_at).getTime();

    const tick = () => {
      const left = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleSubmitAttempt(true);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [attempt?.expires_at, handleSubmitAttempt, submittedResult]);

  // Periodic 15s autosave + focus/visibility proctoring listeners during live exam
  useEffect(() => {
    if (!attempt?.id || submittedResult) return;

    const saveInterval = setInterval(() => {
      flushAutosave();
    }, 15000);

    const onVisibility = () => {
      if (document.hidden && !isCameraPromptGrace()) {
        pendingEventsRef.current.push({
          event_type: "tab_switch",
          details: { timestamp: new Date().toISOString() },
        });
        setTabSwitches((prev) => {
          const next = prev + 1;
          setProctorWarning(
            maxTabSwitches < 99
              ? `Tab switch ${next} of ${maxTabSwitches} allowed. This was recorded.`
              : `Tab switch ${next}. This was recorded.`
          );
          return next;
        });
        flushAutosave();
      }
    };

    const onBlur = () => {
      if (document.hidden || isCameraPromptGrace()) return;
      pendingEventsRef.current.push({
        event_type: "window_blur",
        details: { timestamp: new Date().toISOString() },
      });
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      clearInterval(saveInterval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [attempt?.id, flushAutosave, isCameraPromptGrace, maxTabSwitches, submittedResult]);

  const handleStartExam = async () => {
    if (requireCamera && !cameraVerified) {
      const ok = await requestWebcam();
      if (!ok) return;
    }
    setStarting(true);
    try {
      const data = await assessmentApi.startOrResumeAttempt(numericId, cameraVerified);
      const initialAnswers = data.answers || {};
      seqRef.current = Number(data.answers_seq || 0);
      keystrokeCountRef.current = Number(initialAnswers.keystroke_count || 0);
      answersRef.current = initialAnswers;
      setAnswers(initialAnswers);
      setAttempt(data);
      setActiveQIndex(0);
      autoSubmittedRef.current = false;
      if (cameraVerified) {
        startRecordingIfAvailable();
      }
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Could not start assessment sitting.");
    } finally {
      setStarting(false);
    }
  };

  const handleMcqSelect = (questionId, optIdx) => {
    const next = { ...answersRef.current, [questionId]: optIdx };
    answersRef.current = next;
    setAnswers(next);
  };

  const handleMcqClear = (questionId) => {
    const { [questionId]: _removed, ...rest } = answersRef.current;
    answersRef.current = rest;
    setAnswers(rest);
  };

  const handleTypingChange = (text) => {
    const next = {
      typed_text: text,
      keystroke_count: keystrokeCountRef.current,
    };
    answersRef.current = next;
    setAnswers(next);
  };

  // Return to where the person manages their own assessments (their portal differs by role).
  const backTarget = () => {
    const role = localStorage.getItem("role");
    if (role === "pm" || role === "team_lead") {
      navigate("/pm/training-development?tab=mine");
    } else if (role === "employee") {
      navigate("/employee/assessments");
    } else {
      navigate(-1);
    }
  };

  const backButton = (
    <Button variant="outline" onClick={backTarget}>
      <ArrowLeft className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
      Back
    </Button>
  );

  if (scorecardLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F4F5F9]">
        <LoadingSpinner size="lg" text="Opening the test" />
      </div>
    );
  }

  if (scorecardError || !scorecard) {
    const detail = scorecardError?.response?.data?.detail;
    return (
      <ExamScreen width="max-w-[560px]">
        <EmptyState
          icon={AlertTriangle}
          tone="amber"
          title="This test is not available"
          description={typeof detail === "string" ? detail : "We could not find this test for you"}
          action={backButton}
        />
      </ExamScreen>
    );
  }

  const totalAllowed = Number(scorecard.max_attempts || 1) + Number(scorecard.extra_attempts || 0);
  const attemptsLeft = Math.max(0, totalAllowed - Number(scorecard.attempts_used || 0));
  const dlDate = scorecard.effective_deadline ? new Date(scorecard.effective_deadline) : null;
  const deadlineExpired = dlDate && dlDate < new Date();
  const title = scorecard.assessment_title;

  // Stage 3: result
  if (submittedResult) {
    const { passed, score, time_spent_seconds: spent } = submittedResult;
    const summary = submittedResult.result_summary || {};
    const groups = Object.values(summary.category_breakdown || {});
    return (
      <ExamScreen width="max-w-[560px]" header={<ExamHeader title={title} details="Result" />}>
        <ResultHead
          icon={passed ? CheckCircle2 : XCircle}
          passed={Boolean(passed)}
          title="Your score"
          value={score != null ? `${score}%` : "Not scored"}
          note={[`${formatClock(spent || 0)} taken`, summary.net_wpm !== undefined && `${summary.net_wpm} words a minute`, summary.net_wpm !== undefined && `${summary.accuracy_percent}% accuracy`]
            .filter(Boolean)
            .join(", ")}
        />
        <div className="px-5 py-6 sm:px-[29px]">
          {groups.length > 0 && (
            <GroupBars groups={groups.map((g) => ({ name: g.category_name, percent: Number(g.accuracy_percent || 0), label: `${Math.round(g.accuracy_percent || 0)}%` }))} />
          )}
        </div>
        <div className="flex justify-end border-t border-line bg-surface px-5 py-4 sm:px-[29px]">
          <Button onClick={backTarget}>Back to my assessments</Button>
        </div>
      </ExamScreen>
    );
  }

  // Stage 2: the test itself
  if (attempt) {
    const snap = attempt.question_snapshot || {};
    const overLimit = maxTabSwitches < 99 && tabSwitches > maxTabSwitches;
    const details = `Attempt ${attempt.attempt_number}`;
    const chips = [
      cameraVerified && { icon: Video, label: "Camera on", tone: "ok" },
      tabSwitches > 0 && {
        icon: ShieldAlert,
        label: maxTabSwitches < 99 ? `${tabSwitches} of ${maxTabSwitches} tab switches` : `Tab switches: ${tabSwitches}`,
        tone: overLimit ? "danger" : "warn",
      },
    ].filter(Boolean);
    const banner = submitting ? uploadStatusText || "Submitting your test..." : proctorWarning;
    const bannerTone = submitting ? "info" : overLimit ? "danger" : "warn";
    const camera = cameraVerified ? <CameraMonitorCard videoRef={liveVideoRef} live /> : null;

    return (
      <>
        {snap.test_type === "typing" ? (
          <div className="flex min-h-screen flex-col bg-[#F4F5F9] text-ink">
            <ExamHeader title={title} details={details} chips={chips} secondsLeft={secondsLeft} />
            <ExamBanner tone={bannerTone}>{banner}</ExamBanner>
            <TypingSheet
              passage={snap.passage_text}
              targetWpm={snap.target_wpm || 40}
              minAccuracy={snap.min_accuracy_percent || 90}
              value={answers.typed_text || ""}
              onKeyDown={() => {
                keystrokeCountRef.current += 1;
              }}
              onChange={handleTypingChange}
              onPasteBlocked={() => setProctorWarning("Pasting is blocked in typing tests.")}
              note="saved every 15 seconds"
              side={camera}
              submitting={submitting}
              onSubmit={() => setConfirmSubmitOpen(true)}
            />
          </div>
        ) : (
          <ExamRoom
            title={title}
            details={details}
            chips={chips}
            questions={snap.questions || []}
            sectionOrder={(snap.categories || []).map((c) => c.name)}
            answers={answers}
            onSelect={handleMcqSelect}
            onClear={handleMcqClear}
            activeIndex={activeQIndex}
            onActiveIndexChange={setActiveQIndex}
            onSaveAndNext={flushAutosave}
            secondsLeft={secondsLeft}
            onSubmit={() => setConfirmSubmitOpen(true)}
            submitting={submitting}
            banner={banner}
            bannerTone={bannerTone}
            rail={camera}
          />
        )}
        <ConfirmDialog
          isOpen={confirmSubmitOpen}
          onClose={() => setConfirmSubmitOpen(false)}
          onConfirm={() => handleSubmitAttempt(false)}
          isPending={submitting}
          variant="info"
          title="Submit the test?"
          message="Your answers are scored right away and you cannot change them after this."
          confirmText="Submit test"
        />
      </>
    );
  }

  // Stage 1: rules and camera check
  const hasLiveAttempt = (scorecard.attempts || []).some((a) => a.status === "in_progress");
  const blockedReason =
    scorecard.status === "passed"
      ? "You have already passed this test"
      : scorecard.status === "cancelled"
        ? "This test was cancelled"
        : !hasLiveAttempt && attemptsLeft <= 0
          ? "You have used all your attempts"
          : deadlineExpired
            ? "The deadline has passed"
            : "";

  return (
    <ExamScreen header={<ExamHeader title={title}>{backButton}</ExamHeader>}>
      <div className="space-y-5 p-5 sm:p-[29px]">
        <div>
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Before you begin</h2>
          {overview?.description && <p className="mt-1 text-[13px] leading-normal text-muted">{overview.description}</p>}
        </div>
        <FactTiles
          items={[
            { icon: Clock, value: `${scorecard.duration_minutes} min`, label: "time limit", tone: "blue" },
            { icon: RefreshCw, value: `${attemptsLeft} of ${totalAllowed}`, label: "attempts left", tone: "violet" },
            { icon: ShieldCheck, value: maxTabSwitches >= 99 ? "No limit" : maxTabSwitches, label: "tab switches", tone: "red" },
            { icon: Calendar, value: dlDate ? format(dlDate, "d MMM, h:mm a") : "None", label: "deadline", tone: "amber" },
          ]}
        />
        {blockedReason ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title={blockedReason}
            description={scorecard.best_score != null ? `Your best score is ${scorecard.best_score}%` : undefined}
            className="rounded-control border border-line bg-surface"
          />
        ) : (
          <>
            <RuleList
              rules={[
                { icon: ShieldAlert, text: "Stay on this tab. Switching tabs or leaving the window is recorded." },
                { icon: scorecard.test_type === "typing" ? Keyboard : ListChecks, text: "Your answers are saved as you go. The test is submitted when the time runs out." },
                { icon: Camera, text: requireCamera ? "Your camera must be on. It is recorded during the test." : "Your camera is optional. If you turn it on, it is recorded during the test." },
              ]}
            />
            <div className="mx-auto w-full max-w-[340px]">
              <CameraMonitorCard
                videoRef={videoPreviewRef}
                live={cameraVerified}
                liveLabel="Ready"
                note={requireCamera ? "Needed to start this test" : "Optional for this test"}
                onEnable={requestWebcam}
                error={cameraError}
              />
            </div>
          </>
        )}
      </div>
      {!blockedReason && (
        <div className="flex justify-end border-t border-line bg-surface px-5 py-4 sm:px-[29px]">
          <Button className="!min-h-10" isLoading={starting} loadingText="Starting..." disabled={requireCamera && !cameraVerified} onClick={handleStartExam}>
            <Play className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            {hasLiveAttempt ? "Continue the test" : "Start the test"}
          </Button>
        </div>
      )}
    </ExamScreen>
  );
}
