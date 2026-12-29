/* eslint-disable react/prop-types */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import IconButton from "./IconButton";
import IconTile from "./IconTile";

/**
 * Right-hand drawer for work that needs more room than a dialog.
 *
 *   <Drawer isOpen={open} onClose={close} icon={Settings} title="Configure"
 *     subtitle="..." width={1240} footer={<Button>Save</Button>}>
 *     ...
 *   </Drawer>
 */
export default function Drawer({
  isOpen,
  onClose,
  icon,
  tone = "brand",
  title,
  subtitle,
  badge,
  headerAction,
  footer,
  width = 992,
  bodyClassName = "",
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    const previous = document.body.style.overflow;
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex animate-fade-in justify-end bg-[rgba(13,18,48,.55)]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        style={{ width }}
        className="flex h-full max-w-full animate-drawer-in flex-col bg-white text-ink shadow-drawer"
      >
        <header className="flex shrink-0 items-center gap-[9px] border-b border-line px-4 py-[14px] sm:px-[18px]">
          {icon && <IconTile icon={icon} tone={tone} size="md" />}
          <div className="min-w-0 flex-1 leading-[1.35]">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-bold">{title}</h2>
              {badge}
            </div>
            {subtitle && <p className="text-[12.5px] text-muted">{subtitle}</p>}
          </div>
          {headerAction}
          <IconButton icon={X} label="Close" title="" onClick={onClose} className="!h-[35px] !w-[35px] !rounded-control" />
        </header>
        <div className={`min-h-0 flex-1 overflow-y-auto bg-surface-sunken px-4 py-4 sm:px-[18px] ${bodyClassName}`}>{children}</div>
        {footer && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-white px-4 py-[11px] sm:px-[18px]">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}
