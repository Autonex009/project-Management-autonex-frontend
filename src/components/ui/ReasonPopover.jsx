/* eslint-disable react/prop-types */
import { createPortal } from "react-dom";
import { MessageSquare } from "lucide-react";
import { usePopoverPosition } from "../usePopoverPosition";
import DynamicTooltip from "./DynamicTooltip";

const WIDTH = 256;

/**
 * The reason spelled out in the cell, cut to one line, with the rest on hover.
 *
 * For tables with a column to spare: reading the note without a click beats
 * hiding it behind [ReasonPopover]'s icon. The tooltip only shows when the text
 * is actually cut off, so a short reason doesn't get a card that repeats it.
 */
export const ReasonText = ({ reason, openUpward = false }) => {
  const text = (reason || "").trim();
  if (!text) return <span className="text-muted">-</span>;

  return (
    <DynamicTooltip
      text={text}
      placement={openUpward ? "top" : "bottom"}
      maxWidth={WIDTH}
      className="text-[12.5px] text-ink-soft"
    />
  );
};

/**
 * Message-box icon for a table cell that reveals the note attached to that row
 * in a popover anchored to the icon itself: no modal, so the row stays in view.
 *
 * For a table with room to show the note inline, reach for [ReasonText] instead.
 *
 * The card is drawn in a portal and picks the side with room, so a table that
 * scrolls sideways cannot clip it. `openUpward` is accepted for older callers.
 */
const ReasonPopover = ({ reason, title, subtitle }) => {
  const text = (reason || "").trim();
  const { open, setOpen, position, triggerRef, popoverRef } = usePopoverPosition({
    width: WIDTH,
    deps: [text],
  });

  if (!text) {
    return (
      <span
        className="inline-grid h-8 w-8 place-items-center rounded-lg text-[#A9B0C6]"
        title="No reason provided"
      >
        <MessageSquare className="h-[14px] w-[14px]" aria-hidden="true" />
      </span>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label="View reason"
        title="View reason"
        className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-control-sm border bg-brand-soft text-brand-dark transition-colors ${
          open ? "border-brand" : "border-brand-line hover:border-brand"
        }`}
      >
        <MessageSquare className="h-[14px] w-[14px]" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", top: position.top, left: position.left, width: WIDTH }}
            className="z-[9999] rounded-[10px] border border-line bg-white p-[11px] text-left shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {title && <p className="truncate text-[13px] font-semibold text-ink">{title}</p>}
            {subtitle && <p className="truncate text-[11.5px] text-muted">{subtitle}</p>}
            <p
              className={`whitespace-pre-wrap break-words text-[12.5px] leading-normal text-ink-soft ${
                title || subtitle ? "mt-1.5 border-t border-line-soft pt-1.5" : ""
              }`}
            >
              {text}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
};

export default ReasonPopover;
