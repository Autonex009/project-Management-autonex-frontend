import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export const MultiSelect = ({
  options = [],
  value = [],
  onChange,
  placeholder = "Select...",
  className = "",
  searchable,
  closeOnSelectValues = [],
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const ref = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const toggleOption = (optValue) => {
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
    if (closeOnSelectValues.includes(optValue)) {
      setIsOpen(false);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange([]);
  };

  const handleSelectAll = () => {
    const allVals = options.map((o) => o.value);
    if (value.length === options.length) {
      onChange([]);
    } else {
      onChange(allVals);
    }
  };

  const selectedOptions = options.filter((o) => value.includes(o.value));
  const isAllSelected = options.length > 0 && selectedOptions.length === options.length;

  const showSearch = searchable ?? options.length > 5;

  const filteredOptions = options.filter((opt) =>
    (opt.label || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderTriggerContent = () => {
    if (!value || value.length === 0) {
      return <span className="text-muted truncate">{placeholder}</span>;
    }
    if (value.length === 1) {
      const single = selectedOptions[0];
      return (
        <span className="text-ink font-medium truncate">
          {single ? single.label : placeholder}
        </span>
      );
    }
    return (
      <span className="text-brand-dark font-semibold truncate text-[11.5px] bg-brand-soft px-1.5 py-px rounded-md border border-brand-line">
        {value.length} selected
      </span>
    );
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-[12px] border border-line rounded-control focus:border-brand bg-white flex items-center justify-between min-h-[37px] hover:bg-surface transition-colors text-[13px] text-left cursor-pointer"
      >
        <div className="flex items-center gap-1 min-w-0 flex-1 pr-1">
          {renderTriggerContent()}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 pl-1">
          {value && value.length > 0 && (
            <span
              role="button"
              onClick={handleClear}
              className="p-0.5 rounded hover:bg-surface-head text-muted hover:text-ink transition-colors"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-[14px] h-[14px] text-ink transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute z-[9999] left-0 mt-1 min-w-[200px] w-full bg-white border border-line rounded-control shadow-pop flex flex-col overflow-hidden">
          {showSearch && (
            <div className="p-2 border-b border-line-soft shrink-0">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-[13px] w-[13px] text-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full h-8 pl-[29px] pr-3 text-[12.5px] border border-line rounded-md focus:outline-none focus:border-brand"
                />
              </div>
            </div>
          )}

          {options.length > 2 && (
            <div className="px-[11px] py-2 border-b border-line-soft bg-surface flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-[11.5px] font-semibold text-brand-dark hover:underline transition-colors cursor-pointer"
              >
                {isAllSelected ? "Deselect All" : "Select All"}
              </button>
              {value.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-[11.5px] font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
                >
                  Clear ({value.length})
                </button>
              )}
            </div>
          )}

          <div className="overflow-y-auto p-[5px] max-h-64">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const checked = value.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-surface-head cursor-pointer text-[12.5px] transition-colors ${
                      checked ? "bg-brand-soft text-ink font-semibold" : "text-ink"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOption(opt.value)}
                      className="h-[14px] w-[14px] shrink-0 cursor-pointer"
                    />
                    <span className="truncate">{opt.label}</span>
                  </label>
                );
              })
            ) : (
              <div className="px-3 py-2.5 text-[12.5px] text-muted text-center">
                No matches found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiSelect;
