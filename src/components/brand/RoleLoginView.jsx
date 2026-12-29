/* eslint-disable react/prop-types */
import { Link } from "react-router-dom";
import { AlertCircle, Check, ChevronRight, Eye, EyeOff, FolderKanban, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { AuthLogo, InputField, SCALE } from "./authParts";
import Spinner from "../ui/LoadingSpinner";
import adminPreview from "../../assets/login/admin.webp";
import pmPreview from "../../assets/login/pm.webp";
import employeePreview from "../../assets/login/employee.webp";

const ROLES = [
  {
    key: "admin",
    label: "Admin",
    subtitle: "People, projects and pay",
    icon: ShieldCheck,
    emailPlaceholder: "admin@example.com",
    buttonText: "Sign in as admin",
    headline: "Run the whole company from one place.",
    subline: "See who is in, what needs approval and which projects need people.",
    color: "#3442D9",
    tint: "#EBEDFD",
    panel: "#2733C2",
    preview: adminPreview,
    previewAlt: "The admin dashboard, with example names",
  },
  {
    key: "pm",
    label: "Project manager or lead",
    subtitle: "Your projects and team",
    icon: FolderKanban,
    emailPlaceholder: "manager@example.com",
    buttonText: "Sign in as manager or lead",
    headline: "Keep every project staffed and moving.",
    subline: "Follow your team, finish reviews and fix gaps early.",
    color: "#1A62AB",
    tint: "#E4F0FD",
    panel: "#14508F",
    preview: pmPreview,
    previewAlt: "The projects page for a manager, with example names",
  },
  {
    key: "employee",
    label: "Employee",
    subtitle: "Check-in, leave and lunch",
    icon: User,
    emailPlaceholder: "you@example.com",
    buttonText: "Sign in as employee",
    headline: "Your work day, all in one place.",
    subline: "Check in, pick lunch and plan your leave.",
    color: "#0B7D62",
    tint: "#E6F5EF",
    panel: "#0A5F4B",
    preview: employeePreview,
    previewAlt: "The employee dashboard, with example details",
  },
];

// The picture lies tilted in the panel and fades out towards the bottom right.
const FADE = "linear-gradient(112deg, #000 58%, transparent 92%)";
const TILT_STAGE = {
  perspective: "calc(1520*var(--u))",
  perspectiveOrigin: "20% 30%",
  WebkitMaskImage: FADE,
  maskImage: FADE,
};

export default function RoleLoginView({
  portal = "admin",
  email = "",
  password = "",
  onEmailChange,
  onPasswordChange,
  showPassword = false,
  onTogglePassword,
  onSubmit,
  isPending = false,
  error = null,
  emailInvalid = false,
  passwordInvalid = false,
}) {
  const role = ROLES.find((r) => r.key === portal) || ROLES[0];
  const PasswordIcon = showPassword ? EyeOff : Eye;

  return (
    <div
      style={{ "--role": role.color, "--role-tint": role.tint }}
      className={`${SCALE} flex min-h-screen items-stretch bg-[#FBFBFD] font-sans leading-[1.45] text-ink`}
    >
      <section aria-label="Sign in" className="flex min-w-0 flex-[1_1_480px] flex-col px-[clamp(20px,3.8vw,72px)] py-[calc(27*var(--f))]">
        <AuthLogo />

        <div className="m-auto flex w-full max-w-[max(464px,calc(464*var(--f)))] flex-col gap-[calc(20*var(--f))] py-[calc(20*var(--f))]">
          <div>
            <h1 className="text-[length:calc(29*var(--f))] font-bold leading-[1.15] tracking-[-0.03em]">Welcome back</h1>
            <p className="mt-[calc(6*var(--f))] text-[length:calc(13.5*var(--f))] text-muted">Choose your role to sign in</p>
          </div>

          <nav aria-label="Your role" className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-[calc(9*var(--f))]">
            {ROLES.map(({ key, label, subtitle, icon: Icon, color, tint }) => {
              const on = key === role.key;
              return (
                <Link
                  key={key}
                  to={`/login/${key}`}
                  aria-current={on ? "page" : undefined}
                  style={on ? { borderColor: color, background: tint } : undefined}
                  className="relative flex min-h-[calc(110*var(--f))] flex-col items-start gap-[calc(9*var(--f))] rounded-[calc(13*var(--f))] border-2 border-[#C6CCDD] bg-white p-[calc(12*var(--f))] text-ink transition-colors hover:border-[#A9B0C6]"
                >
                  <span
                    style={on ? { background: color, color: "#fff" } : undefined}
                    className="grid h-[calc(34*var(--f))] w-[calc(34*var(--f))] place-items-center rounded-[calc(10*var(--f))] bg-surface-head text-muted"
                  >
                    <Icon className="h-[calc(18*var(--f))] w-[calc(18*var(--f))]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="leading-[1.35]">
                    <strong className="block text-[length:calc(13*var(--f))] font-bold">{label}</strong>
                    <span className="block text-[length:calc(11.5*var(--f))] text-muted">{subtitle}</span>
                  </span>
                  {on && (
                    <span
                      style={{ background: color }}
                      className="absolute right-[calc(10*var(--f))] top-[calc(10*var(--f))] grid h-[calc(19*var(--f))] w-[calc(19*var(--f))] place-items-center rounded-full text-white"
                    >
                      <Check className="h-[calc(11*var(--f))] w-[calc(11*var(--f))]" strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <form onSubmit={onSubmit} className="flex flex-col gap-[calc(20*var(--f))]">
            <div className="flex flex-col gap-[calc(14*var(--f))]">
              <InputField
                id="login-email"
                label="Email"
                icon={Mail}
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={onEmailChange}
                placeholder={role.emailPlaceholder}
                invalid={emailInvalid}
              />
              <InputField
                id="login-password"
                label="Password"
                icon={Lock}
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={onPasswordChange}
                placeholder="Your password"
                invalid={passwordInvalid}
              >
                <button
                  type="button"
                  onClick={onTogglePassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="grid h-[calc(32*var(--f))] w-[calc(32*var(--f))] shrink-0 cursor-pointer place-items-center rounded-[calc(7*var(--f))] text-muted transition-colors hover:text-ink"
                >
                  <PasswordIcon className="h-[calc(16*var(--f))] w-[calc(16*var(--f))]" strokeWidth={2} aria-hidden="true" />
                </button>
              </InputField>

              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[length:calc(12*var(--f))]">
                <label className="flex cursor-pointer select-none items-center gap-[calc(8*var(--f))]">
                  <input
                    type="checkbox"
                    defaultChecked
                    style={{ accentColor: role.color }}
                    className="m-0 h-[calc(15*var(--f))] w-[calc(15*var(--f))] cursor-pointer"
                  />
                  Keep me signed in
                </label>
                <Link
                  to={`/forgot-password?portal=${role.key}`}
                  className="px-0.5 py-1.5 font-bold text-[var(--role)] underline underline-offset-[3px]"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-[calc(9*var(--f))] rounded-[calc(10*var(--f))] border border-[#EDA9B4] bg-[#FCE8EB] px-[calc(13*var(--f))] py-[calc(10*var(--f))] text-[length:calc(12.5*var(--f))] text-[#A3142D]"
              >
                <AlertCircle className="mt-px h-[calc(16*var(--f))] w-[calc(16*var(--f))] shrink-0" strokeWidth={2} aria-hidden="true" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="flex min-h-[calc(45*var(--f))] w-full cursor-pointer items-center justify-center gap-[calc(9*var(--f))] rounded-[calc(11*var(--f))] bg-[var(--role)] px-[calc(16*var(--f))] text-[length:calc(14.5*var(--f))] font-bold text-white transition-[filter] hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Spinner size="sm" color="white" text="Signing in..." />
              ) : (
                <>
                  {role.buttonText}
                  <ChevronRight className="h-[calc(16*var(--f))] w-[calc(16*var(--f))]" strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-[length:calc(13*var(--f))]">
            New to Autonex?{" "}
            <Link
              to="/employee-signup"
              state={{ portal: role.key }}
              className="text-[length:calc(12*var(--f))] font-bold text-[var(--role)] underline underline-offset-[3px]"
            >
              Request access
            </Link>
          </p>
        </div>

        <span className="text-[length:calc(11.5*var(--f))] text-muted">© {new Date().getFullYear()} Autonex</span>
      </section>

      <section
        aria-label={role.headline}
        style={{ background: role.panel }}
        className="m-[calc(11*var(--u))] hidden min-h-[400px] min-w-0 flex-[1.25_1_512px] flex-col overflow-hidden rounded-[calc(22*var(--u))] pl-[clamp(20px,3.35vw,64px)] pt-[calc(51*var(--u))] text-white lg:flex"
      >
        <div className="min-h-[calc(115*var(--u))] max-w-[calc(576*var(--u))] pr-5">
          <h2 className="max-w-[12em] text-balance text-[length:calc(37*var(--u))] font-bold leading-[1.12] tracking-[-0.035em]">{role.headline}</h2>
          <p className="mt-[calc(10*var(--u))] text-[length:calc(14.5*var(--u))] leading-normal">{role.subline}</p>
        </div>
        <div className="relative mt-[calc(32*var(--u))] min-h-[336px] flex-1">
          <div
            key={role.key}
            style={TILT_STAGE}
            className="absolute bottom-0 left-[calc(-96*var(--u))] right-0 top-[calc(-24*var(--u))] animate-scale-in"
          >
            <div className="absolute left-[calc(106*var(--u))] top-[calc(48*var(--u))] w-full origin-top-left overflow-hidden rounded-[calc(21*var(--u))] border-[length:calc(7*var(--u))] border-white/[.38] shadow-[0_40px_72px_rgba(6,10,70,.5)] [transform:rotateX(14deg)_rotateY(-20deg)_rotateZ(5deg)]">
              <img src={role.preview} alt={role.previewAlt} width="2640" height="1890" className="block h-auto w-full max-w-none" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
