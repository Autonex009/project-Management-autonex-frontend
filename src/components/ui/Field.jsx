/* eslint-disable react/prop-types */
/**
 * Label, control and help or error text.
 *   <Field label="Role" icon={Briefcase} htmlFor="role" required>
 *     <input id="role" className="input" />
 *   </Field>
 */
export default function Field({ label, icon: Icon, htmlFor, required = false, hint, error, action, className = "", children }) {
  return (
    <div className={`flex min-w-0 flex-col gap-[6px] ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2.5">
          <label htmlFor={htmlFor} className="field-label">
            {Icon && <Icon className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
            {label}
            {required && <span className="-ml-1 text-[#B01732]">*</span>}
          </label>
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-[11.5px] font-medium text-[#A3142D]">{error}</p>
      ) : (
        hint && <p className="text-[11.5px] text-muted">{hint}</p>
      )}
    </div>
  );
}
