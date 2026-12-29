/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Details that appear while the pointer or keyboard focus is on `children`.
 * Drawn above the page, so tables that scroll sideways cannot cut it off.
 *
 *   <HoverCard title="Assigned projects" count={3} content={<Tags />}>...</HoverCard>
 *
 * With `disabled` only the children render.
 */
export default function HoverCard({ title, count, content, disabled = false, width = 240, className = "", children }) {
  const ref = useRef(null);
  const [place, setPlace] = useState(null);

  useEffect(() => {
    if (!place) return undefined;
    const close = () => setPlace(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [place]);

  const open = () => {
    if (disabled || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(box.left, window.innerWidth - width - 8));
    setPlace(
      box.bottom > window.innerHeight * 0.6
        ? { left, bottom: window.innerHeight - box.top + 6 }
        : { left, top: box.bottom + 6 },
    );
  };

  return (
    <div
      ref={ref}
      className={className}
      onMouseEnter={open}
      onMouseLeave={() => setPlace(null)}
      onFocus={open}
      onBlur={() => setPlace(null)}
    >
      {children}
      {place &&
        createPortal(
          <div
            role="tooltip"
            className="pointer-events-none fixed z-[10000] flex flex-col gap-2 rounded-[10px] border border-line bg-white p-3 text-[12px] text-ink shadow-pop"
            style={{ ...place, width }}
          >
            {title && (
              <div className="flex items-center justify-between gap-2 border-b border-line-faint pb-2 font-semibold">
                {title}
                {count != null && <span className="font-normal text-muted">{count}</span>}
              </div>
            )}
            {content}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Wrapping tags for a hover card. */
export const HoverTags = ({ items = [] }) => (
  <div className="flex flex-wrap gap-1">
    {items.map((name, i) => (
      <span key={i} className="max-w-full break-words rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11.5px]">
        {name}
      </span>
    ))}
  </div>
);
