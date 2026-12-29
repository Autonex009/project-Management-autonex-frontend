import { Search, X } from "lucide-react";

const SIZES = {
  sm: "h-8 text-[12.5px] rounded-control-sm",
  md: "h-[37px] text-[13px] rounded-control",
  lg: "h-[38px] text-[13.5px] rounded-control",
};

const SearchBar = ({
  value = "",
  onChange,
  placeholder = "Search...",
  className = "",
  width = "w-52",
  size = "md",
  responsive = false,
  clearable = false,
  disabled = false,
  autoFocus = false,
}) => {
  const wrapperWidth = responsive ? "" : width;
  const sizeClass = SIZES[size] || SIZES.md;

  return (
    <div
      className={`relative ${responsive ? "flex-1 sm:flex-none" : ""} ${wrapperWidth} ${className}`
        .replace(/\s+/g, " ")
        .trim()}
    >
      <Search className="absolute left-[12px] top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-muted pointer-events-none" strokeWidth={2} aria-hidden="true" />
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder.replace(/\.+$/, "")}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus}
        className={[
          "w-full",
          responsive ? "sm:w-64" : "",
          "pl-[35px]",
          clearable && value ? "pr-10" : "pr-4",
          sizeClass,
          "bg-white border border-line text-ink",
          "outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/20 focus-visible:outline-none",
          "disabled:bg-surface-sunken disabled:text-faint disabled:cursor-not-allowed",
          "transition-colors",
        ]
          .filter(Boolean)
          .join(" ")}
      />
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition-colors hover:bg-surface-head hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
