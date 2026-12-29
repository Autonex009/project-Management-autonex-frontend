/* eslint-disable react/prop-types */
import { createPortal } from "react-dom";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { isIntern } from "../../utils/leaveTypes";
import { usePopoverPosition } from "../usePopoverPosition";

const WIDTH = 240;

export default function OverLimitHoverCard({ leave, employeeType = "", className = "" }) {
  const remarkText = leave?.approval_remark;
  const { open, setOpen, position, triggerRef, popoverRef, scheduleClose } = usePopoverPosition({
    width: WIDTH,
    deps: [remarkText],
  });

  // Full-time employees have no monthly limit.
  // The consecutive days rule is hard-blocked at submission, so they should never be "flagged".
  if (!isIntern(employeeType)) {
    return null;
  }

  return (
    <span
      ref={triggerRef}
      tabIndex={0}
      aria-label="Leave flagged"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={scheduleClose}
      onFocus={() => setOpen(true)}
      onBlur={scheduleClose}
      className={`grid shrink-0 cursor-help place-items-center rounded-full text-[#B26A00] ${className}`}
    >
      <AlertCircle className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", top: position.top, left: position.left, width: WIDTH }}
            className="pointer-events-none z-[9999] rounded-[10px] border border-line bg-white p-[11px] text-left text-ink shadow-pop"
          >
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#6B4100]">
              <AlertTriangle className="h-[13px] w-[13px] shrink-0" aria-hidden="true" />
              Over the limit
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-muted">
              This request goes over the monthly leave limit.
            </p>
            {remarkText && (
              <p className="mt-1.5 border-t border-line-soft pt-1.5 text-[11.5px] text-muted">
                <span className="font-semibold text-ink">Remark: </span>
                {remarkText}
              </p>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}
