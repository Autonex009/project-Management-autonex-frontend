import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, FileText, HelpCircle, Lock } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import Spinner from "../../components/ui/LoadingSpinner";
import Modal from "../../components/ui/Modal";
import Tabs from "../../components/ui/Tabs";
import { Glyph, Pill } from "../../components/employee/dashParts";
import {
  Blocks,
  LearnButton,
  LearnCard,
  LearnHead,
  StepDot,
} from "../../components/employee/learnParts";
import { onboardingApi } from "../../services/api";
import toast from "react-hot-toast";
import YouTube from "react-youtube";
import { setPageDetailTitle } from "../../utils/pageDetailTitle";
import { clampPassingScore } from "../../utils/onboarding";

/** First incomplete section index, or last index if all complete. -1 if no sections. */
function getActiveSectionIndex(sections, completedSections) {
  if (!sections?.length) return -1;
  const idx = sections.findIndex((s) => !completedSections.has(s.id));
  return idx === -1 ? sections.length - 1 : idx;
}

const ModuleView = () => {
  const { moduleId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [moduleData, setModuleData] = useState(null);
  const [completedSections, setCompletedSections] = useState(new Set());
  const [activeTab, setActiveTab] = useState("content");
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [modalData, setModalData] = useState(null);
  const [finishedVideos, setFinishedVideos] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("finishedVideos")) || {};
    } catch {
      return {};
    }
  });

  const ytPlayerRef = useRef(null);
  const maxTimeWatchedRef = useRef(0);
  const trackingIntervalRef = useRef(null);

  // Safely compute the current section ID before early returns for our cleanup hook
  const safeActiveSectionIndex = getActiveSectionIndex(
    moduleData?.sections,
    completedSections,
  );
  const safeCurrentSectionId =
    moduleData?.sections?.[safeActiveSectionIndex]?.id;

  // Clean up interval on unmount, tab change, or section change to prevent memory leaks
  useEffect(() => {
    return () => {
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
        trackingIntervalRef.current = null;
      }
    };
  }, [activeTab, safeCurrentSectionId]);

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userId = user.id;
  const basePath = location.pathname.startsWith("/pm") ? "/pm/onboarding" : "/employee/onboarding";

  useEffect(() => {
    if (!userId || !moduleId) return;

    Promise.all([
      onboardingApi.getModule(moduleId),
      onboardingApi.getProgress(userId),
    ])
      .then(([moduleResult, progressResult]) => {
        if (moduleResult && moduleResult.sections) {
          moduleResult.sections.sort((a, b) => a.order - b.order);
        }
        setModuleData(moduleResult);
        setCompletedSections(new Set(progressResult.map((p) => p.section_id)));
      })
      .catch((err) => {
        console.error("Failed to load module details:", err);
        if (err.response && err.response.status === 403) {
          setError(
            "This module is locked. You must complete the previous module and pass its quizzes before accessing this level.",
          );
        } else {
          setError("Could not load module training content.");
        }
      })
      .finally(() => setLoading(false));
  }, [userId, moduleId]);

  useEffect(() => {
    if (moduleData) {
      setPageDetailTitle(moduleData.order ? `Module ${moduleData.order}` : "Module");
    }
    return () => setPageDetailTitle(null);
  }, [moduleData]);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Spinner size="md" text="Loading module lessons..." />
      </div>
    );
  }

  if (error || !moduleData) {
    return (
      <LearnCard>
        <EmptyState
          icon={Lock}
          tone="red"
          title={error || "Module not found."}
          action={
            <LearnButton kind="plain" icon="back" onClick={() => navigate(basePath)}>
              Back to onboarding
            </LearnButton>
          }
        />
      </LearnCard>
    );
  }

  // Determine the current active section (first uncompleted section, or the last one)
  const activeSectionIndex = getActiveSectionIndex(
    moduleData.sections,
    completedSections,
  );
  const currentSection = moduleData.sections[activeSectionIndex];

  const getEmbeddedDriveUrl = (url) => {
    if (!url) return "";
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match) return `https://drive.google.com/file/d/${match[1]}/preview`;
    if (url.includes("/preview")) return url;
    if (url.includes("/view")) return url.replace("/view", "/preview");
    return url;
  };

  const getYouTubeId = (url) => {
    if (!url) return null;
    const match = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?]+)/,
    );
    return match ? match[1] : null;
  };

  const markVideoFinished = (id) => {
    setFinishedVideos((prev) => {
      const next = { ...prev, [id]: true };
      sessionStorage.setItem("finishedVideos", JSON.stringify(next));
      return next;
    });
    toast.success("Video completed! You can now take the quiz.");
    if (currentSection?.questions && currentSection.questions.length > 0) {
      setActiveTab("quiz");
    }
  };

  const parseOptions = (options) => {
    if (Array.isArray(options)) return options;
    try {
      return JSON.parse(options);
    } catch {
      return [];
    }
  };

  const handleMarkComplete = async (sectionId) => {
    try {
      await onboardingApi.recordProgress(moduleId, sectionId, userId);
      setCompletedSections(new Set([...completedSections, sectionId]));
      toast.success("Section completed successfully!");
      setActiveTab("content");
    } catch (e) {
      console.error("Failed to mark complete:", e);
      toast.error("Failed to update progress.");
    }
  };

  const handleAdvance = () => {
    const nextIdx = moduleData.sections.findIndex(
      (s, idx) => idx > activeSectionIndex && !completedSections.has(s.id),
    );
    if (nextIdx !== -1) {
      setLoading(true);
      onboardingApi
        .getModule(moduleId)
        .then((res) => {
          setModuleData(res);
          setActiveTab("content");
          setSelectedAnswers({});
          setQuizSubmitted({});
        })
        .finally(() => setLoading(false));
    } else {
      navigate(basePath);
    }
  };

  const handleQuizSubmit = async (sectionId) => {
    if (
      !currentSection ||
      !currentSection.questions ||
      currentSection.questions.length === 0
    )
      return;

    const answers = currentSection.questions.map((q) => ({
      question_id: q.id,
      chosen_index: selectedAnswers[q.id] ?? -1,
    }));

    try {
      const result = await onboardingApi.submitQuiz(sectionId, answers, userId);
      const passingScore = clampPassingScore(
        currentSection.quiz_passing_score ?? currentSection.quizPassingScore,
      );
      const passed = result.score >= passingScore;

      setQuizSubmitted({
        ...quizSubmitted,
        [sectionId]: {
          ...result,
          passingScore,
          passed,
        },
      });

      setModalData({
        score: result.score,
        correctCount: result.correctCount,
        totalQuestions: result.totalQuestions || answers.length,
        passingScore,
        passed,
        sectionId,
      });
      setShowScoreModal(true);

      if (passed) {
        await onboardingApi.recordProgress(moduleId, sectionId, userId);
        setCompletedSections(new Set([...completedSections, sectionId]));
      }
    } catch (e) {
      console.error("Quiz submit failed:", e);
      toast.error("Failed to submit quiz.");
    }
  };

  const handleRetakeQuiz = (sectionId) => {
    const nextAnswers = { ...selectedAnswers };
    currentSection?.questions?.forEach((q) => {
      delete nextAnswers[q.id];
    });
    setSelectedAnswers(nextAnswers);

    const nextSubmitted = { ...quizSubmitted };
    delete nextSubmitted[sectionId];
    setQuizSubmitted(nextSubmitted);
  };

  const handleQuizTabClick = () => {
    const ytId = getYouTubeId(currentSection?.video_url);
    if (ytId && !finishedVideos[currentSection.id]) {
      toast.error("Please finish watching the video lesson first!");
      return;
    }
    setActiveTab("quiz");
  };

  const startTrackingVideo = (player) => {
    if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);
    trackingIntervalRef.current = setInterval(() => {
      if (!player || typeof player.getCurrentTime !== "function") return;
      const currentTime = player.getCurrentTime();
      // If they skipped forward by more than 2 seconds, snap them back
      if (currentTime > maxTimeWatchedRef.current + 2) {
        player.seekTo(maxTimeWatchedRef.current);
        toast.error(
          "Skipping forward is not allowed. Please watch the full video.",
          { id: "yt-skip" },
        );
      } else {
        maxTimeWatchedRef.current = Math.max(
          maxTimeWatchedRef.current,
          currentTime,
        );
      }
    }, 500);
  };

  const stopTrackingVideo = () => {
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }
  };

  const totalSections = moduleData.sections.length;
  const totalCompleted = moduleData.sections.filter(s => completedSections.has(s.id)).length;
  const overallProgress =
    totalSections === 0
      ? 0
      : Math.round((totalCompleted / totalSections) * 100);
  const currentPassingScore = clampPassingScore(
    currentSection?.quiz_passing_score ?? currentSection?.quizPassingScore,
  );
  const answeredCurrentQuestions =
    currentSection?.questions?.filter(
      (q) => selectedAnswers[q.id] !== undefined,
    ).length || 0;

  const questions = currentSection?.questions || [];
  const quizResult = currentSection ? quizSubmitted[currentSection.id] : null;
  const sectionDone = currentSection ? completedSections.has(currentSection.id) : false;
  const isLastSection = activeSectionIndex === totalSections - 1;
  const advanceLabel = isLastSection ? "Finish module" : "Next lesson";
  // A passed quiz already moved on to the next lesson, so show its study material.
  const closeScoreModal = () => {
    setShowScoreModal(false);
    if (modalData.passed) setActiveTab("content");
  };
  const canComplete = !sectionDone && activeTab === "content" && questions.length === 0;
  const canSubmitQuiz = activeTab === "quiz" && !quizResult && questions.length > 0;

  return (
    <div className="flex flex-col gap-[12.8px]">
      <LearnCard>
        <div className="flex flex-wrap items-center gap-[12.8px] px-[14px] py-4 sm:px-[19.2px]">
          <LearnButton
            kind="plain"
            className="w-[35.2px] !px-0"
            aria-label="Back to onboarding"
            title="Back to onboarding"
            onClick={() => navigate(basePath)}
          >
            <Glyph name="back" size={16} />
          </LearnButton>
          <div className="min-w-0 flex-[1_1_200px] leading-[1.45]">
            <h2 className="text-[20px] font-bold tracking-[-.03em]">
              {currentSection ? currentSection.title : moduleData.title}
            </h2>
            <span className="text-[12.8px] text-muted">
              {moduleData.order ? `Module ${moduleData.order}, ` : ""}
              {moduleData.title}
            </span>
          </div>
          {currentSection && (
            <Pill tone={sectionDone ? "green" : "brand"} icon={sectionDone ? "check" : undefined}>
              Lesson {activeSectionIndex + 1} of {totalSections}
            </Pill>
          )}
        </div>
        {moduleData.assessment_url && (
          <div className="flex flex-wrap items-center gap-x-[12.8px] gap-y-[9.6px] border-t border-[#EBC06A] bg-[#FFFAF0] px-[14px] py-[12.8px] sm:px-[19.2px]">
            <Glyph name="medal" size={17.6} className="text-[#6B4100]" />
            <div className="min-w-0 flex-[1_1_200px] text-[12.8px] leading-[1.5]">
              <strong className="font-bold text-[#6B4100]">The assessment for this module is open</strong>
              <span className="block text-[12px] text-muted">Take it to get certified. It opens in a new tab.</span>
            </div>
            <a
              href={moduleData.assessment_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[35.2px] items-center gap-[6.4px] rounded-[9px] bg-brand px-[14.4px] text-[12px] font-semibold text-white transition-colors hover:bg-brand-dark hover:text-white"
            >
              <Glyph name="play" size={13.6} />
              Start assessment
            </a>
          </div>
        )}
      </LearnCard>

      <div className="flex flex-wrap items-start gap-[11.2px]">
        <div className="flex min-w-0 flex-[999_1_min(100%,520px)] flex-col gap-[12.8px]">
          {currentSection ? (
            <>
              <Tabs
                label="Lesson"
                items={[
                  { key: "content", label: "Study material", icon: BookOpen },
                  questions.length > 0 && {
                    key: "quiz",
                    label: `Quiz, ${questions.length} ${questions.length === 1 ? "question" : "questions"}`,
                    icon: HelpCircle,
                  },
                ]}
                value={activeTab}
                onChange={(tab) => (tab === "quiz" ? handleQuizTabClick() : setActiveTab(tab))}
              />

              {activeTab === "content" && (
                <>
                  {currentSection.video_url && (
                    <div className="relative aspect-video w-full overflow-hidden rounded-[13px] border border-line bg-ink">
                      {getYouTubeId(currentSection.video_url) ? (
                        <YouTube
                          videoId={getYouTubeId(currentSection.video_url)}
                          opts={{
                            width: "100%",
                            height: "100%",
                            playerVars: {
                              controls: 1, // Re-enable controls so they can go backward
                              disablekb: 0,
                              rel: 0,
                              modestbranding: 1,
                              fs: 0, // Hide fullscreen button
                              iv_load_policy: 3, // Hide annotations/cards
                            },
                          }}
                          className="absolute inset-0 w-full h-full"
                          iframeClassName="w-full h-full border-0"
                          onReady={(e) => {
                            ytPlayerRef.current = e.target;
                            maxTimeWatchedRef.current = 0; // Reset on load
                          }}
                          onPlay={(e) => startTrackingVideo(e.target)}
                          onPause={stopTrackingVideo}
                          onEnd={() => {
                            stopTrackingVideo();
                            markVideoFinished(currentSection.id);
                          }}
                        />
                      ) : (
                        <iframe
                          src={getEmbeddedDriveUrl(currentSection.video_url)}
                          className="absolute inset-0 w-full h-full border-0"
                          allow="autoplay"
                          allowFullScreen
                          title="Video lesson player"
                        />
                      )}
                    </div>
                  )}

                  {currentSection.description && (
                    <LearnCard delay={0.22} className="px-[14px] py-4 sm:px-[19.2px]">
                      <h3 className="text-[14.4px] font-semibold tracking-[-.02em]">What you will learn</h3>
                      <p className="mt-1.5 whitespace-pre-line text-[12.8px] leading-[1.6] text-muted">
                        {currentSection.description}
                      </p>
                    </LearnCard>
                  )}

                  {currentSection.documents?.map((doc, i) => (
                    <LearnCard key={doc.id} delay={0.28 + i * 0.06}>
                      <LearnHead icon="doc" tone="blue" title={doc.title} subtitle={(doc.type || "Document").toUpperCase()}>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${doc.title} in a new tab`}
                          className="inline-flex h-[30.4px] items-center gap-1.5 rounded-lg border border-line bg-white px-[10.4px] text-[12px] font-semibold text-brand-dark transition-colors hover:bg-surface-head"
                        >
                          Open
                          <Glyph name="next" size={12} />
                        </a>
                      </LearnHead>
                      <div className="relative aspect-[4/3] w-full bg-surface-sunken">
                        <iframe
                          src={getEmbeddedDriveUrl(doc.url)}
                          className="absolute inset-0 h-full w-full border-0"
                          allowFullScreen
                          title={doc.title}
                        />
                      </div>
                    </LearnCard>
                  ))}
                </>
              )}

              {activeTab === "quiz" && questions.length > 0 && (
                <LearnCard delay={0}>
                  <LearnHead
                    icon="clip"
                    tone="brand"
                    title="Lesson quiz"
                    subtitle={`You need ${currentPassingScore}% to pass`}
                  >
                    {!quizResult && (
                      <Pill>
                        {answeredCurrentQuestions} of {questions.length} answered
                      </Pill>
                    )}
                  </LearnHead>
                  {quizResult ? (
                    <div className="flex flex-wrap items-center gap-[14.4px] px-[14px] py-4 sm:px-[19.2px]">
                      <strong className="text-[28.8px] font-bold leading-[1.15] tracking-[-.03em]">
                        {quizResult.score}%
                      </strong>
                      <div className="min-w-0 flex-[1_1_160px] leading-[1.45]">
                        <strong className="block text-[13.6px] font-semibold">
                          {quizResult.passed ? "You passed the quiz" : "You did not pass this time"}
                        </strong>
                        <span className="text-[12px] text-muted">
                          {quizResult.correctCount} of {quizResult.totalQuestions} answers correct
                        </span>
                      </div>
                      {quizResult.passed ? (
                        <Pill tone="green" icon="check">
                          Passed
                        </Pill>
                      ) : (
                        <LearnButton icon="retry" onClick={() => handleRetakeQuiz(currentSection.id)}>
                          Try again
                        </LearnButton>
                      )}
                    </div>
                  ) : (
                    <ol>
                      {questions.map((q, i) => (
                        <li
                          key={q.id}
                          className={`px-[14px] py-4 sm:px-[19.2px] ${
                            i < questions.length - 1 ? "border-b border-line-faint" : ""
                          }`}
                        >
                          <fieldset>
                            <legend className="text-[13.6px] font-semibold leading-[1.45]">
                              {i + 1}. {q.question}
                            </legend>
                            <div className="mt-[9.6px] grid grid-cols-1 gap-2 md:grid-cols-2">
                              {parseOptions(q.options).map((opt, optIdx) => {
                                const isSelected = selectedAnswers[q.id] === optIdx;
                                return (
                                  <label
                                    key={optIdx}
                                    className={`flex cursor-pointer items-center gap-[9.6px] rounded-[10.4px] border px-3 py-[10.4px] text-[12.8px] transition-colors focus-within:ring-2 focus-within:ring-brand-line ${
                                      isSelected
                                        ? "border-brand bg-[#F3F5FF] font-semibold text-brand-dark"
                                        : "border-line bg-white text-ink hover:bg-surface-head"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`question-${q.id}`}
                                      checked={isSelected}
                                      onChange={() => setSelectedAnswers({ ...selectedAnswers, [q.id]: optIdx })}
                                      className="h-4 w-4 shrink-0 accent-brand"
                                    />
                                    <span className="min-w-0">{opt}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </fieldset>
                        </li>
                      ))}
                    </ol>
                  )}
                </LearnCard>
              )}

              {(canComplete || canSubmitQuiz || sectionDone) && (
                <div className="flex flex-wrap justify-end gap-2">
                  {canComplete && (
                    <LearnButton icon="check" onClick={() => handleMarkComplete(currentSection.id)}>
                      Complete lesson
                    </LearnButton>
                  )}
                  {canSubmitQuiz && (
                    <LearnButton
                      kind={sectionDone ? "plain" : "primary"}
                      onClick={() => handleQuizSubmit(currentSection.id)}
                      disabled={answeredCurrentQuestions < questions.length}
                    >
                      Submit answers
                    </LearnButton>
                  )}
                  {sectionDone && (
                    <LearnButton trailing="next" onClick={handleAdvance}>
                      {advanceLabel}
                    </LearnButton>
                  )}
                </div>
              )}
            </>
          ) : (
            <LearnCard>
              <EmptyState icon={FileText} title="This module has no lessons yet" />
            </LearnCard>
          )}
        </div>

        <LearnCard delay={0.22} className="flex-[1_1_240px]">
          <LearnHead
            icon="book"
            tone="green"
            title="Lessons"
            subtitle={`${totalCompleted} of ${totalSections} completed`}
          />
          <ol className="py-[6.4px]">
            {moduleData.sections.map((s, idx) => {
              const isComplete = completedSections.has(s.id);
              const isCurrent = activeSectionIndex === idx;
              const isLast = idx === totalSections - 1;
              return (
                <li
                  key={s.id}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`relative flex items-center gap-[11.2px] px-[14px] py-[8px] sm:px-[19.2px] ${
                    isCurrent ? "bg-[#F3F5FF]" : ""
                  }`}
                >
                  {!isLast && (
                    <i
                      aria-hidden="true"
                      className={`absolute bottom-[-10px] left-[25.6px] top-[calc(50%+15px)] w-[2.4px] sm:left-[30.8px] ${
                        isComplete && completedSections.has(moduleData.sections[idx + 1].id) ? "bg-[#8FCDB6]" : "bg-line"
                      }`}
                    />
                  )}
                  <StepDot state={isComplete ? "done" : isCurrent ? "current" : "locked"} number={idx + 1} size={25.6} />
                  <span
                    className={`min-w-0 text-[12.8px] leading-[1.4] ${
                      isCurrent ? "font-semibold text-ink" : isComplete ? "text-ink" : "text-[#5D657F]"
                    }`}
                  >
                    {s.title}
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="border-t border-line bg-[#F7F8FB] px-[14px] py-3 sm:px-[19.2px]">
            <div className="flex items-center gap-[11.2px]">
              <strong className="text-[14.4px] font-bold">{overallProgress}%</strong>
              <Blocks done={totalCompleted} total={totalSections} />
            </div>
            <p className="mt-1 text-[12px] text-muted">Finish every lesson to unlock the next module</p>
          </div>
        </LearnCard>
      </div>

      {showScoreModal && modalData && (
        <Modal isOpen onClose={closeScoreModal} size="sm">
          <Modal.Header onClose={closeScoreModal}>
            <h2>{modalData.passed ? "You passed the quiz" : "You did not pass this time"}</h2>
          </Modal.Header>
          <Modal.Body>
            <div
              className={`rounded-[13px] border px-4 py-5 text-center ${
                modalData.passed ? "border-[#8FCDB6] bg-[#E1F4EC] text-[#075A44]" : "border-[#EBC06A] bg-[#FFF8E8] text-[#6B4100]"
              }`}
            >
              <strong className="block text-[36px] font-bold leading-[1.15] tracking-[-.03em]">{modalData.score}%</strong>
              <span className="text-[12.8px]">
                {modalData.correctCount} of {modalData.totalQuestions} answers correct
              </span>
            </div>
            <p className="mt-3 text-center text-[12.8px] text-muted">
              {modalData.passed
                ? "This lesson is complete."
                : `You need ${modalData.passingScore}% to pass. Read the material again or retake the quiz.`}
            </p>
          </Modal.Body>
          <Modal.Footer>
            {modalData.passed ? (
              <LearnButton
                trailing="next"
                onClick={() => {
                  closeScoreModal();
                  if (sectionDone) handleAdvance();
                }}
              >
                {sectionDone ? "Finish module" : "Next lesson"}
              </LearnButton>
            ) : (
              <>
                <LearnButton
                  kind="plain"
                  onClick={() => {
                    setShowScoreModal(false);
                    setActiveTab("content");
                  }}
                >
                  Study material
                </LearnButton>
                <LearnButton
                  icon="retry"
                  onClick={() => {
                    setShowScoreModal(false);
                    handleRetakeQuiz(modalData.sectionId);
                  }}
                >
                  Try again
                </LearnButton>
              </>
            )}
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default ModuleView;
