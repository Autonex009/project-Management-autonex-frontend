/* eslint-disable react/prop-types, react-refresh/only-export-components */
// Pieces shared by the sign-in and request-access pages.
import Logo from "../ui/Logo";

// Sizes are written for a 1536 x 862 window and follow the window from there, so
// a short one keeps the same proportions. --f is the form (it stays readable),
// --u the picture panel. Phones and tablets use the plain sizes.
export const SCALE =
  "[--f:1px] [--u:1px] lg:[--f:clamp(0.9px,min(100vw/1536,100vh/862),1.25px)] lg:[--u:clamp(0.78px,min(100vw/1536,100vh/862),1.25px)]";

export const InputField = ({ id, label, icon: Icon, invalid, children, ...input }) => (
  <div>
    <label htmlFor={id} className="mb-[calc(6*var(--f))] block text-[length:calc(12*var(--f))] font-semibold">
      {label}
    </label>
    <div
      className={`flex h-[calc(43*var(--f))] items-center gap-[calc(10*var(--f))] rounded-[calc(10*var(--f))] border bg-white pl-[calc(13*var(--f))] pr-[calc(6*var(--f))] transition-shadow focus-within:border-[var(--role)] focus-within:ring-[3px] focus-within:ring-[var(--role-tint)] ${
        invalid ? "border-[#D12F49]" : "border-[#A9B0C6]"
      }`}
    >
      <Icon className="h-[calc(16*var(--f))] w-[calc(16*var(--f))] shrink-0 text-muted" strokeWidth={2} aria-hidden="true" />
      <input
        id={id}
        required
        aria-invalid={invalid || undefined}
        className="h-[calc(38*var(--f))] min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:calc(13.5*var(--f))] text-ink outline-none placeholder:text-[#5D657F] focus:outline-none focus:ring-0 focus-visible:outline-none"
        {...input}
      />
      {children}
    </div>
  </div>
);

export const AuthLogo = () => (
  <div className="flex items-center gap-[calc(10*var(--f))]">
    <Logo size={35} className="h-[calc(35*var(--f))] w-[calc(35*var(--f))]" />
    <strong className="text-[length:calc(18.5*var(--f))] font-bold tracking-[-0.03em]">Autonex</strong>
  </div>
);
