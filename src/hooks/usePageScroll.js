import { useEffect, useRef } from "react";
import useScrollStore from "../store/useScrollStore";

export function usePageScroll(pageKey, { enabled = true } = {}) {
  const setScrollPosition = useScrollStore((s) => s.setScrollPosition);
  const restoredRef = useRef(false);

  useEffect(() => {
    if (!enabled || !pageKey) return;
    const main = document.querySelector("main");
    if (!main) return;

    // Read once: following the stored value would jump back in the middle of a smooth scroll.
    const savedY = useScrollStore.getState().scrollPositions[pageKey] ?? 0;
    let restore;
    if (!restoredRef.current && savedY > 0) {
      restore = setTimeout(() => {
        restoredRef.current = true;
        main.scrollTop = savedY;
      }, 40);
    }

    const onScroll = () => setScrollPosition(pageKey, main.scrollTop);
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(restore);
      main.removeEventListener("scroll", onScroll);
      setScrollPosition(pageKey, main.scrollTop);
    };
  }, [pageKey, enabled, setScrollPosition]);
}