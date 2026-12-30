import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";

const optionLabel = (opt) => (typeof opt === "string" ? opt : (opt?.label ?? ""));

const Dropdown = ({
  options = [],
  value,
  onChange,
  placeholder = "Select",
  disabled = false,
  className = "",
  editable = false,
  allowCreate = true,
  optionsClassName = "w-full",
  defaultOpen = false,
  // Adds a filter box above the option list. Unlike `editable` this stays a plain
  // select — the trigger keeps showing the selected option's *label*, so it is safe
  // for option lists whose value differs from its label (e.g. an id).
  searchable = false,
  searchPlaceholder = "Search...",
  // 'auto' | 'top' | 'bottom' — auto flips upwards if space below the trigger is limited
  placement = "auto",
  icon: Icon, // optional leading icon, shown in brand blue
  size = "md", // "md" 46px | "sm" 40px
  // Draws the list on top of the page, for places that cut it off, such as a table.
  floating = false,
  ariaLabel,
}) => {
  const sizeClass = size === "sm" ? "h-8 px-3 text-[12.5px] rounded-control-sm" : "h-[37px] px-[12px] text-[13px] rounded-control";
  const [open, setOpen] = useState(defaultOpen);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [spot, setSpot] = useState(null);
  const ref = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !listRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    document.addEventListener("pointerdown", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
      document.removeEventListener("pointerdown", handler);
    };
  }, []);

  // When mounted already-open (e.g. auto-opened on a tab switch), scroll it
  // into view so the options are visible inside the scrollable modal body.
  useEffect(() => {
    if (defaultOpen && ref.current) {
      ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (open && editable && inputRef.current) {
      inputRef.current.focus();
    }
    if (open && searchable && searchRef.current) {
      searchRef.current.focus();
    }
  }, [open, editable, searchable]);

  // A stale query would silently hide options the next time the list opens.
  useEffect(() => {
    if (!open && searchable) setSearchText("");
  }, [open, searchable]);

  // Dynamic placement calculation: auto-flips upwards if space below is limited
  useEffect(() => {
    if (!open || !ref.current) return;

    const checkPlacement = () => {
      if (!ref.current) return;
      if (floating) {
        const box = ref.current.getBoundingClientRect();
        const up = window.innerHeight - box.bottom < 260 && box.top > window.innerHeight - box.bottom;
        setSpot({
          position: "fixed",
          left: box.left,
          width: box.width,
          ...(up ? { bottom: window.innerHeight - box.top + 4 } : { top: box.bottom + 4 }),
        });
        return;
      }
      if (placement === "top") {
        setOpenUpwards(true);
        return;
      }
      if (placement === "bottom") {
        setOpenUpwards(false);
        return;
      }
      const rect = ref.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const estimatedHeight = 260;

      if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
        setOpenUpwards(true);
      } else {
        setOpenUpwards(false);
      }
    };

    checkPlacement();
    window.addEventListener("resize", checkPlacement);
    window.addEventListener("scroll", checkPlacement, true);
    return () => {
      window.removeEventListener("resize", checkPlacement);
      window.removeEventListener("scroll", checkPlacement, true);
    };
  }, [open, placement, floating]);

  const positionClass =
    placement === "top" || (placement === "auto" && openUpwards)
      ? "bottom-full mb-1"
      : "top-full mt-1";

  const displayValue = options.find(
    (opt) => (typeof opt === "string" ? opt : opt.value) === value,
  )
    ? typeof options.find(
        (opt) => (typeof opt === "string" ? opt : opt.value) === value,
      ) === "string"
      ? options.find(
          (opt) => (typeof opt === "string" ? opt : opt.value) === value,
        )
      : options.find(
          (opt) => (typeof opt === "string" ? opt : opt.value) === value,
        )?.label
    : placeholder;

  const filteredOptions = editable
    ? options.filter((opt) => {
        const label = typeof opt === "string" ? opt : opt.label;
        return label.toLowerCase().includes(searchText.toLowerCase());
      })
    : options;

  const query = searchable ? searchText.trim().toLowerCase() : "";
  const searchedOptions = query
    ? options.filter((opt) => optionLabel(opt).toLowerCase().includes(query))
    : options;

  const handleSelect = (optValue) => {
    onChange(optValue);
    setOpen(false);
    setSearchText("");
  };

  useEffect(() => {
    if (!open || !floating) return undefined;
    const escape = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open, floating]);

  const place = (list) => (floating ? spot && createPortal(list, document.body) : list);

  if (editable) {
    const displayText = searchText !== "" ? searchText : value || "";

    return (
      <div ref={ref} className={`relative block ${className}`}>
        <div 
          onClick={(e) => {
            // If they clicked the input itself, let the input's own events handle it
            if (e.target === inputRef.current) return;
            if (open) {
              setOpen(false);
            } else {
              setOpen(true);
              inputRef.current?.focus();
            }
          }}
          className={`w-full flex items-center gap-1.5 border border-line bg-white transition-colors focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand/20 cursor-text ${sizeClass}`}
        >
          <input
            ref={inputRef}
            type="text"
            placeholder={placeholder}
            value={displayText}
            onChange={(e) => {
              setSearchText(e.target.value);
              if (e.target.value === "") {
                onChange("");
              }
              setOpen(true);
            }}
            onClick={(e) => {
               // Allow input click to just open if closed, or let user place cursor if open
               if (!open) setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            disabled={disabled}
            className="min-w-0 flex-1 outline-none focus-visible:outline-none bg-transparent text-ink"
          />
          {displayText && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setSearchText("");
              }}
              aria-label="Clear" className="p-0.5 text-muted hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(!open);
            }}
            className="p-0.5 flex-shrink-0 focus:outline-none"
          >
            <ChevronDown
              className={`w-[14px] h-[14px] text-muted transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
        </div>
        {open && !disabled && (
          <div
            className={`absolute left-0 ${positionClass} z-[9999] ${optionsClassName} bg-white border border-line rounded-control shadow-pop p-1 max-h-72 overflow-y-auto`}
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const optValue = typeof opt === "string" ? opt : opt.value;
                const optLabel = typeof opt === "string" ? opt : opt.label;
                if (optValue === "") return null;
                return (
                  <button
                    key={optValue}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onChange(optValue);
                      setSearchText("");
                      setOpen(false);
                    }}
                    className={`block w-full text-left rounded-option px-3 py-2 text-[12.5px] leading-snug whitespace-normal transition-colors ${
                      optValue === value
                        ? "bg-brand-soft text-brand-dark font-semibold"
                        : "text-ink hover:bg-surface-head"
                    }`}
                  >
                    {optLabel}
                  </button>
                );
              })
            ) : searchText ? (
              allowCreate ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(searchText);
                    setSearchText("");
                    setOpen(false);
                  }}
                  className="w-full text-left rounded-option px-3 py-2 text-[12.5px] font-semibold text-brand-dark hover:bg-brand-soft transition-colors"
                >
                  Create "{searchText}"
                </button>
              ) : (
                <div className="px-3 py-2 text-[12.5px] text-muted">
                  No matches found
                </div>
              )
            ) : (
              <div className="px-3 py-2 text-[12.5px] text-muted">No options</div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className={`relative block ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          !disabled && setOpen((o) => !o);
        }}
        disabled={disabled}
        aria-expanded={open}
        aria-label={ariaLabel && `${ariaLabel}, ${displayValue}`}
        className={`w-full flex items-center justify-between gap-2 border bg-white text-ink transition-colors ${open ? "border-brand" : "border-line hover:bg-surface"} ${sizeClass} ${
          disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
          <span className="truncate whitespace-nowrap">{displayValue}</span>
        </span>
        <ChevronDown
          className={`w-[14px] h-[14px] text-ink transition-transform shrink-0 pointer-events-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && !disabled && place(
        <div
          ref={listRef}
          style={floating ? spot : undefined}
          className={`${floating ? "" : `absolute left-0 ${positionClass} ${optionsClassName}`} z-[9999] bg-white border border-line rounded-control shadow-pop overflow-hidden`}
        >
          {searchable && (
            <div className="border-b border-line-soft p-1.5">
              <div className="flex items-center gap-1.5 rounded-md bg-surface-sunken px-2 py-2">
                <Search className="h-[13px] w-[13px] shrink-0 text-muted" />
                <input
                  ref={searchRef}
                  type="text"
                  value={searchText}
                  placeholder={searchPlaceholder}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setOpen(false);
                    }
                  }}
                  className="w-full bg-transparent text-[12.5px] text-ink outline-none focus-visible:outline-none"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSearchText("");
                      searchRef.current?.focus();
                    }}
                    aria-label="Clear" className="p-0.5 text-muted hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="max-h-72 overflow-y-auto p-1.5">
            {searchedOptions.length === 0 ? (
              <div className="px-3 py-2 text-[12.5px] text-muted">
                {query ? "No matches" : "No options"}
              </div>
            ) : (
              searchedOptions.map((opt) => {
                const optValue = typeof opt === "string" ? opt : opt.value;
                const optLabel = typeof opt === "string" ? opt : opt.label;
                return (
                  <button
                    key={optValue}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onChange(optValue);
                      setSearchText("");
                      setOpen(false);
                    }}
                    className={`block w-full text-left rounded-option px-3 py-2 text-[12.5px] leading-snug whitespace-normal transition-colors ${
                      optValue === value
                        ? "bg-brand-soft text-brand-dark font-semibold"
                        : "text-ink hover:bg-surface-head"
                    }`}
                  >
                    {optLabel}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dropdown;
