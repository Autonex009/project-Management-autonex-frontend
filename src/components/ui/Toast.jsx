import React, { useState, useRef, useEffect } from "react";
import { useToaster, resolveValue, toast } from "react-hot-toast";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  WifiOff,
  Loader2,
  X,
} from "lucide-react";

/**
 * Modern Stacked Toast Notification System (Sonner / Untitled UI Style)
 *
 * Features:
 * 1. 3D Card Stack: Multiple notifications stack neatly behind each other like a deck of cards
 * 2. Hover to Expand: Hovering smoothly expands the stack to reveal all active cards
 * 3. Countdown Loading Line: Smoothly animated progress bar at the bottom showing exact time to auto-dismiss
 * 4. Interactive Close: Sleek cross button (✕) to dismiss instantly
 * 5. Minimalist White Theme: Double-ring circular icons, crisp typography, subtle borders, soft shadows
 */

const PROGRESS_KEYFRAMES = `
@keyframes toastCountdownLine {
  0% {
    width: 100%;
  }
  100% {
    width: 0%;
  }
}
`;

function ToastCard({ t, index, isExpanded, isHovered, onHeightChange }) {
  const cardRef = useRef(null);
  const rawMessage = resolveValue(t.message, t);
  const isString = typeof rawMessage === "string";

  // Measure height for smooth stack expansion
  useEffect(() => {
    if (cardRef.current) {
      onHeightChange(t.id, cardRef.current.offsetHeight);
    }
  }, [t.id, onHeightChange, rawMessage]);

  // Check if this is an actual Wi-Fi restriction block (ONLY on error)
  const isWifiBlockError =
    t.type === "error" &&
    isString &&
    (rawMessage.includes("Office Wi-Fi") ||
      rawMessage.includes("authorized office network") ||
      rawMessage.toLowerCase().includes("check-in blocked") ||
      t.icon === "📶");

  // Determine category
  let category = t.type;
  if (isWifiBlockError) {
    category = "wifi-error";
  }

  // Parse title and description
  let title = "";
  let description = rawMessage;

  if (isString) {
    if (rawMessage.startsWith("✓ ")) {
      title = "Successfully updated";
      description = rawMessage.replace(/^✓\s*/, "");
    } else if (rawMessage.includes(": ") && !rawMessage.startsWith("http")) {
      const splitIdx = rawMessage.indexOf(": ");
      const potentialTitle = rawMessage.substring(0, splitIdx).trim();
      if (potentialTitle.length <= 35) {
        title = potentialTitle;
        description = rawMessage.substring(splitIdx + 2).trim();
      }
    }

    if (!title) {
      if (category === "success") title = "Success";
      else if (category === "wifi-error") title = "Check-in blocked";
      else if (category === "error") title = "Action failed";
      else if (category === "loading") title = "Please wait";
      else title = "Notification";
    }
  }

  // Visual configuration matching Untitled UI
  const config = {
    success: {
      ring: "",
      iconBg: "bg-emerald-50 border border-emerald-200 text-emerald-700",
      icon: <CheckCircle2 className="w-[14px] h-[14px]" />,
      progressBar: "bg-emerald-500",
      actionText: "Dismiss",
      actionSecondary: null,
    },
    error: {
      ring: "",
      iconBg: "bg-rose-50 border border-rose-200 text-rose-700",
      icon: <AlertCircle className="w-[14px] h-[14px]" />,
      progressBar: "bg-rose-500",
      actionText: "Dismiss",
      actionSecondary: null,
    },
    "wifi-error": {
      ring: "",
      iconBg: "bg-amber-50 border border-amber-200 text-amber-700",
      icon: <WifiOff className="w-[14px] h-[14px]" />,
      progressBar: "bg-amber-500",
      actionText: "Dismiss",
      actionSecondary: "Office Wi-Fi Required",
    },
    loading: {
      ring: "",
      iconBg: "bg-indigo-50 border border-indigo-200 text-indigo-700",
      icon: <Loader2 className="w-[14px] h-[14px] animate-spin" />,
      progressBar: "bg-indigo-500",
      actionText: null,
      actionSecondary: null,
    },
    blank: {
      ring: "",
      iconBg: "bg-surface-sunken border border-line text-ink",
      icon: <Info className="w-[14px] h-[14px]" />,
      progressBar: "bg-gray-400",
      actionText: "Dismiss",
      actionSecondary: null,
    },
  };

  const style = config[category] || config.blank;
  const toastDuration = t.duration || 5000;

  // Format IP in description if present
  const renderFormattedDescription = (text) => {
    if (!isString) return text;
    const ipMatch = text.match(/\(([\d\.:a-fA-F]+)\)/);
    if (ipMatch) {
      const parts = text.split(ipMatch[0]);
      return (
        <span>
          {parts[0]}
          <span className="inline-flex items-center px-1.5 py-0.2 mx-0.5 font-mono text-[11px] font-semibold rounded-md bg-surface-head text-ink border border-line">
            {ipMatch[1]}
          </span>
          {parts[1]}
        </span>
      );
    }
    return text;
  };

  // Stacking calculation
  let transform = "";
  let zIndex = 50 - index;
  let opacity = 1;
  let pointerEvents = "auto";

  if (!isExpanded) {
    if (index === 0) {
      transform = "translate3d(0, 0, 0) scale(1)";
      opacity = 1;
    } else if (index === 1) {
      transform = "translate3d(0, 12px, 0) scale(0.96)";
      opacity = 0.92;
    } else if (index === 2) {
      transform = "translate3d(0, 24px, 0) scale(0.92)";
      opacity = 0.75;
    } else {
      transform = "translate3d(0, 32px, 0) scale(0.88)";
      opacity = 0;
      pointerEvents = "none";
    }
  }

  return (
    <div
      ref={cardRef}
      style={{
        zIndex,
        opacity,
        pointerEvents,
        transform,
        transformOrigin: "bottom center",
      }}
      className={`
        relative w-full max-w-[390px] p-4 bg-white border border-line rounded-2xl
        shadow-pop overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
      `}
    >
      <div className="flex items-start gap-3.5">
        {/* Double-Ring Icon Container */}
        <div className="shrink-0 pt-0.5">
          <div
            className={`w-[30px] h-[30px] rounded-full flex items-center justify-center ${style.ring} ${style.iconBg}`}
          >
            {style.icon}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          <h4 className="text-[13px] font-semibold text-ink leading-snug">
            {title}
          </h4>
          <div className="text-[12.5px] text-muted mt-0.5 leading-snug font-normal">
            {renderFormattedDescription(description)}
          </div>

          {/* Action Link Row */}
          {style.actionText && (
            <div className="flex items-center gap-3 mt-3 pt-0.5">
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="text-[11.5px] font-semibold text-brand-dark hover:underline transition-colors cursor-pointer"
              >
                {style.actionText}
              </button>
              {style.actionSecondary && (
                <span className="text-[11.5px] font-semibold text-[#6B4100]">
                  {style.actionSecondary}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Close Cross Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toast.dismiss(t.id);
          }}
          className="shrink-0 p-1 -mr-1 -mt-1 text-muted hover:text-ink rounded-lg hover:bg-surface-head transition-colors cursor-pointer"
          title="Dismiss"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4 stroke-[2]" />
        </button>
      </div>

      {/* Countdown Loading Line */}
      {t.type !== "loading" && toastDuration !== Infinity && (
        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#E0E4EF] overflow-hidden">
          <div
            key={`${t.id}-${t.createdAt || 0}`}
            className={`h-full ${style.progressBar}`}
            style={{
              animation: `toastCountdownLine ${toastDuration}ms linear forwards`,
              animationPlayState: isHovered ? "paused" : "running",
            }}
          />
        </div>
      )}
    </div>
  );
}

export function StackedToaster({ toastOptions }) {
  const { toasts, handlers } = useToaster(toastOptions);
  const [isHovered, setIsHovered] = useState(false);
  const heightsRef = useRef({});

  const handleHeightChange = (id, height) => {
    heightsRef.current[id] = height;
  };

  // Only take visible toasts, newest first
  const visibleToasts = toasts.filter((t) => t.visible);
  const reversed = [...visibleToasts].reverse();

  if (visibleToasts.length === 0) return null;

  return (
    <>
      <style>{PROGRESS_KEYFRAMES}</style>
      <div
        className="fixed top-5 right-5 z-[100000] pointer-events-none flex flex-col items-end"
        onMouseEnter={() => {
          setIsHovered(true);
          handlers.startPause();
        }}
        onMouseLeave={() => {
          setIsHovered(false);
          handlers.endPause();
        }}
      >
        <div className="relative pointer-events-auto flex flex-col items-end gap-2.5 w-[390px]">
          {reversed.map((t, idx) => {
            return (
              <div
                key={t.id}
                className={`w-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  !isHovered && idx > 0 ? "absolute top-0 right-0" : ""
                }`}
              >
                <ToastCard
                  t={t}
                  index={idx}
                  isExpanded={isHovered}
                  isHovered={isHovered}
                  onHeightChange={handleHeightChange}
                />
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default StackedToaster;
