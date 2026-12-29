/* eslint-disable react/prop-types */
/**
 * Row between the KPI cards and the table: search and main action on the left
 * (children), export and filters pushed to the right (`right`).
 */
export default function Toolbar({ children, right, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-[9px] ${className}`}>
      {children}
      {right && <div className="flex max-w-full flex-wrap items-center gap-2 sm:ml-auto">{right}</div>}
    </div>
  );
}
