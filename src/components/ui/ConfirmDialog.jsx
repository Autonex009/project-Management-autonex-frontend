import { createPortal } from "react-dom";
import { X, AlertTriangle, Trash2, Info } from "lucide-react";
import Button from "./Button";
import IconButton from "./IconButton";
import IconTile from "./IconTile";

const VARIANTS = {
  danger: { icon: Trash2, tone: "red" },
  warning: { icon: AlertTriangle, tone: "amber" },
  info: { icon: Info, tone: "brand" },
};

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Are you sure?",
  message = "",
  details = null,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger",
  isPending = false,
}) {
  if (!isOpen) return null;

  const styles = VARIANTS[variant] || VARIANTS.danger;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[rgba(13,18,48,.55)] animate-fade-in"
      onClick={isPending ? undefined : onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-dialog animate-scale-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-[14px]">
          <div className="flex items-center gap-3">
            <IconTile icon={styles.icon} tone={styles.tone} />
            <h2 className="text-[15px] font-bold leading-[1.25] text-ink">{title}</h2>
          </div>
          <IconButton icon={X} label="Close" title="" onClick={onClose} disabled={isPending} />
        </div>

        {/* Content */}
        <div className="px-6 pt-4">
          {message && (
            <p className="text-[13px] leading-normal text-ink-soft">{message}</p>
          )}

          {Array.isArray(details) && details.length > 0 && (
            <dl className="mt-4 space-y-2 rounded-[10px] border border-line bg-surface p-4">
              {details.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-[10px] text-[12.5px]"
                >
                  <dt className="text-slate-500">{row.label}</dt>
                  <dd
                    className={`font-semibold ${row.highlight ? "text-rose-600" : "text-slate-800"}`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {typeof details === "string" && details.trim().length > 0 && (
            <p className="mt-3 text-[12.5px] leading-normal text-muted bg-surface p-[11px] rounded-[10px] border border-line">
              {details}
            </p>
          )}

          {/* Footer Actions */}
          <div className="-mx-6 mt-6 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-6 py-[11px]">
            <Button
              type="button"
              variant="cancel"
              onClick={onClose}
              disabled={isPending}
            >
              {cancelText}
            </Button>
            <Button
              type="button"
              variant={
                variant === "info"
                  ? "blue"
                  : variant === "warning"
                    ? "warning"
                    : "danger"
              }
              onClick={onConfirm}
              disabled={isPending}
              isLoading={isPending}
              loadingText="Working..."
            >
              {confirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
