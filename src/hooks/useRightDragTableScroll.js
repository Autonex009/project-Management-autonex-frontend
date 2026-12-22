import { useEffect } from "react";

const DRAG_THRESHOLD_PX = 4;
const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable='true'], [contenteditable='']";

/**
 * Finds the nearest horizontally scrollable container for a table element.
 * Returns null if the target is not inside a table, is an editable control,
 * or has no horizontal overflow to scroll.
 *
 * @param {EventTarget | null} target
 * @returns {HTMLElement | null}
 */
export function findHorizontalTableScroller(target) {
  if (typeof window === "undefined" || !(target instanceof Element)) return null;
  if (target.closest(EDITABLE_SELECTOR)) return null;
  if (!target.closest("table")) return null;

  let el = target;
  while (el && el !== document.documentElement) {
    if (el !== document.body) {
      const { overflowX } = window.getComputedStyle(el);
      if (
        (overflowX === "auto" || overflowX === "scroll") &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        return el;
      }
    }
    el = el.parentElement;
  }

  const root = document.scrollingElement;
  if (root && root.scrollWidth > root.clientWidth + 1) {
    return root;
  }
  return null;
}

/**
 * Enables Excalidraw-style right-click-and-drag horizontal panning
 * across all horizontally scrollable tables in the application.
 * A plain right-click without dragging still opens the normal context menu.
 */
export function useRightDragTableScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    let activeState = null;
    let suppressNextContextMenu = false;
    let suppressResetTimer = null;

    const clearSuppressTimer = () => {
      if (suppressResetTimer !== null) {
        window.clearTimeout(suppressResetTimer);
        suppressResetTimer = null;
      }
    };

    const stopDragging = () => {
      if (!activeState) return;
      const { didDrag, prevCursor, prevUserSelect } = activeState;

      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", stopDragging);

      if (didDrag) {
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        suppressNextContextMenu = true;
        clearSuppressTimer();
        suppressResetTimer = window.setTimeout(() => {
          suppressNextContextMenu = false;
          suppressResetTimer = null;
        }, 150);
      }

      activeState = null;
    };

    const handleMouseMove = (e) => {
      if (!activeState) return;
      // If right button is no longer pressed (e.g. released outside window), stop cleanly.
      if ((e.buttons & 2) === 0) {
        stopDragging();
        return;
      }

      const deltaX = e.clientX - activeState.startX;
      if (!activeState.didDrag) {
        if (Math.abs(deltaX) <= DRAG_THRESHOLD_PX) return;
        activeState.didDrag = true;
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }

      activeState.scroller.scrollLeft = activeState.startScrollLeft - deltaX;
    };

    const handleMouseUp = (e) => {
      if (e.button === 2 || !activeState) {
        stopDragging();
      }
    };

    const handleMouseDown = (e) => {
      if (e.button !== 2) return;
      const scroller = findHorizontalTableScroller(e.target);
      if (!scroller) return;

      stopDragging();
      suppressNextContextMenu = false;
      clearSuppressTimer();

      activeState = {
        scroller,
        startX: e.clientX,
        startScrollLeft: scroller.scrollLeft,
        didDrag: false,
        prevCursor: document.body.style.cursor,
        prevUserSelect: document.body.style.userSelect,
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      window.addEventListener("blur", stopDragging);
    };

    const handleContextMenu = (e) => {
      if (!suppressNextContextMenu) return;
      e.preventDefault();
      e.stopPropagation();
      suppressNextContextMenu = false;
      clearSuppressTimer();
    };

    window.addEventListener("mousedown", handleMouseDown, { capture: true });
    window.addEventListener("contextmenu", handleContextMenu, { capture: true });

    return () => {
      stopDragging();
      clearSuppressTimer();
      window.removeEventListener("mousedown", handleMouseDown, { capture: true });
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true });
    };
  }, []);
}

export default useRightDragTableScroll;
