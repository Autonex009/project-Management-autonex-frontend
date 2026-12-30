import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

const FIRST_LOOK = 600; // ms the first page stays up, so the move to the next one is seen
const HIGHLIGHT = 4200; // ms, same as `show-target` in index.css

/**
 * Opened with `state={{ showEmployee: id }}`, a paged list moves to that person's page,
 * scrolls to their row and highlights it for a few seconds.
 *
 * `findPage(id)` gives the page number (or a promise of it), or nothing when they are not listed.
 * Returns a `rowClassName` for <Table>.
 */
export default function useShowEmployee({ ready, rows, findPage, setPage }) {
  const { state, pathname, search } = useLocation();
  const navigate = useNavigate();
  const [id, setId] = useState(state?.showEmployee ?? null);
  const find = useRef(findPage);
  find.current = findPage;

  useEffect(() => {
    if (!id || !ready) return undefined;
    let live = true;
    const pause = new Promise((done) => setTimeout(done, FIRST_LOOK));
    Promise.all([find.current(id), pause])
      .then(([page]) => {
        if (!page) throw new Error("not listed");
        if (live) setPage(page);
      })
      .catch(() => {
        if (!live) return;
        setId(null);
        toast.error("Could not find this person in the list");
      });
    return () => {
      live = false;
    };
  }, [id, ready, setPage]);

  const found = Boolean(id) && rows.some((row) => row.id === id);
  useEffect(() => {
    if (!found) return undefined;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scroll = setTimeout(() => {
      document.querySelector("tr.show-target")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    }, 250);
    const done = setTimeout(() => {
      setId(null);
      // So that a refresh or the back button does not play it again.
      navigate(pathname + search, { replace: true, state: null });
    }, HIGHLIGHT);
    return () => {
      clearTimeout(scroll);
      clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found]);

  return (row) => (id ? `show-row ${row.id === id ? "show-target" : ""}` : "");
}
