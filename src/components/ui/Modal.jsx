import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import IconButton from "./IconButton";

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  full: "max-w-[98vw]",
};

const FOOTER_ALIGN = {
  end: "justify-end",
  center: "justify-center",
  between: "justify-between",
  start: "justify-start",
};

// ── Slot components ──────────────────────────────────────────────────────────

function ModalHeader({ children, onClose, className = "" }) {
  return (
    <div
      className={`flex items-center justify-between gap-[9px] px-6 py-[14px] border-b border-line flex-shrink-0 [&_h2]:!text-[15px] [&_h2]:!font-bold [&_h2]:text-ink [&_h3]:!text-[15px] [&_h3]:!font-bold [&_h3]:text-ink ${className}`}
    >
      <div className="flex-1 min-w-0">{children}</div>
      {onClose && (
        <IconButton icon={X} label="Close" title="" onClick={onClose} className="!h-[35px] !w-[35px] !rounded-control" />
      )}
    </div>
  );
}

function ModalBody({ children, className = "" }) {
  return (
    <div className={`flex-1 overflow-y-auto p-6 ${className}`}>{children}</div>
  );
}

function ModalFooter({ children, align = "end", className = "" }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 px-6 py-[11px] border-t border-line bg-surface flex-shrink-0 ${FOOTER_ALIGN[align] || FOOTER_ALIGN.end} ${className}`}
    >
      {children}
    </div>
  );
}

// ── Compact Modal Variant ────────────────────────────────────────────────────

function CompactModalHeader({ children, onClose, className = "" }) {
  return (
    <div
      className={`flex items-center justify-between gap-[9px] px-6 py-[11px] border-b border-line bg-white flex-shrink-0 ${className}`}
    >
      <div className="flex-1 min-w-0">{children}</div>

      {onClose && (
        <IconButton icon={X} label="Close" title="" onClick={onClose} />
      )}
    </div>
  );
}

function CompactModalBody({ children, className = "" }) {
  return (
    <div className={`flex-1 overflow-y-auto px-6 py-[14px] ${className}`}>
      {children}
    </div>
  );
}

function CompactModalFooter({ children, align = "end", className = "" }) {
  return (
    <div
      className={`
 flex flex-wrap items-center gap-2
 px-6 py-[11px]
 border-t border-line
 bg-surface
 flex-shrink-0
 ${FOOTER_ALIGN[align] || FOOTER_ALIGN.end}
 ${className}
 `}
    >
      {children}
    </div>
  );
}

// ── Main Modal ───────────────────────────────────────────────────────────────

export default function Modal({
  isOpen,
  onClose,
  size = "md",
  maxHeight = "90vh",
  disableBackdropClose = false,
  className = "",
  align = "center", // "top" keeps the heading still while the content changes height
  children,
}) {
  // Escape key — respects disableBackdropClose
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (e.key === "Escape" && !disableBackdropClose) onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose, disableBackdropClose]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] flex justify-center p-4 bg-[rgba(13,18,48,.55)] animate-fade-in ${align === "top" ? "items-start sm:pt-14" : "items-center"}`}
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        className={`w-full ${SIZES[size] || SIZES.md} bg-white rounded-3xl shadow-dialog flex flex-col overflow-hidden animate-scale-in ${className}`}
        style={{ maxHeight }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

Modal.Header = ModalHeader;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;

// Compact variant
Modal.Compact = function CompactModal({
  isOpen,
  onClose,
  size = "4xl",
  maxHeight = "90vh",
  disableBackdropClose = false,
  className = "",
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handler = (e) => {
      if (e.key === "Escape" && !disableBackdropClose) {
        onClose();
      }
    };

    document.addEventListener("keydown", handler);

    return () => {
      document.removeEventListener("keydown", handler);
    };
  }, [isOpen, onClose, disableBackdropClose]);

  useEffect(() => {
    if (!isOpen) return;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="
 fixed inset-0 z-[9999]
 flex items-center justify-center
 p-3 sm:p-4
 bg-[rgba(13,18,48,.55)]
 animate-fade-in
 "
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        className={`
 w-full
 ${SIZES[size] || SIZES["4xl"]}
 bg-white
 rounded-3xl
 shadow-dialog
 flex flex-col
 overflow-hidden
 animate-scale-in
 ${className}
 `}
        style={{ maxHeight }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
};

Modal.Compact.Header = CompactModalHeader;
Modal.Compact.Body = CompactModalBody;
Modal.Compact.Footer = CompactModalFooter;
