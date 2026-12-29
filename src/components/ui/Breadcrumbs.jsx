import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, ArrowLeft } from "lucide-react";

// Reusable breadcrumb bar. Renders a static root crumb ("Autonex") followed by
// the navigation trail. Every crumb except the last is a link back to that page
// (using the exact path — including query string — it was visited at, so you
// return to the same view). Pair with `useBreadcrumbTrail` to build `items`.
//
// items: [{ name, path }] — path is the full pathname+search to navigate to.
const Breadcrumbs = ({
  items = [],
  homeHref = "/",
  homeLabel = "Autonex",
  homeIcon = null,
  className = "",
  showBackButton = true,
}) => {
  const navigate = useNavigate();
  const hasParent = items.length > 1;
  const parentCrumb = hasParent ? items[items.length - 2] : null;

  const handleBack = () => {
    if (parentCrumb?.path) {
      navigate(parentCrumb.path);
    } else if (items.length === 1 && homeHref) {
      navigate(homeHref);
    } else {
      navigate(-1);
    }
  };

  return (
    <nav
      className={`flex items-center gap-1.5 text-[13px] min-w-0 ${className}`}
      aria-label="Breadcrumb"
    >
      {showBackButton && hasParent && (
        <button
          type="button"
          onClick={handleBack}
          title={`Back to ${parentCrumb?.name || "previous page"}`}
          className="grid h-[29px] w-[29px] place-items-center text-muted hover:text-ink hover:bg-surface-head rounded-control-sm transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-[14px] h-[14px]" />
        </button>
      )}

      <Link
        to={homeHref}
        className="flex items-center gap-[9px] shrink-0 font-medium text-ink-soft hover:text-ink transition-colors"
      >
        {homeIcon}
        <span className="hidden sm:inline">{homeLabel}</span>
      </Link>

      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        return (
          <span
            key={`${item.path}-${i}`}
            className="flex items-center gap-1.5 min-w-0"
          >
            <ChevronRight className="w-4 h-4 shrink-0 text-muted" />
            {isLast ? (
              <span className="font-medium text-ink truncate">
                {item.name}
              </span>
            ) : (
              <Link
                to={item.path}
                className="font-medium text-ink-soft hover:text-ink truncate transition-colors"
              >
                {item.name}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;
