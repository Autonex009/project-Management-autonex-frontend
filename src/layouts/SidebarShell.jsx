/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import Logo from "../components/ui/Logo";
import UserAvatar from "../components/ui/UserAvatar";

const rowBase =
  "flex min-h-[27px] w-full select-none items-center gap-2.5 rounded-[8px] px-[10px] text-[12px] transition-colors";
const rowActive = "bg-brand font-semibold text-white";
const rowIdle = "text-[#2A3150] hover:bg-[#E7E9F1] hover:text-ink";

const actionBase =
  "grid h-[29px] flex-1 cursor-pointer place-items-center rounded-control-sm border transition-colors [&>svg]:h-[13px] [&>svg]:w-[13px]";
const actionIdle = "border-line bg-white text-ink-soft hover:bg-surface-head hover:text-ink";
const actionActive = "border-brand bg-brand text-white";

/**
 * Sidebar shared by the Admin, HR, PM and Employee portals.
 *
 * groups:  [{ id, title, items: [{ name, href, icon }] }]
 * counts:  { [href]: number } — small number pill on a row, hidden at zero
 * profile: { href, name, roleLabel, avatarUrl }
 * actions: [{ label, icon, to } | { label, icon, onClick, danger }]
 */
export default function SidebarShell({
  portalLabel,
  groups = [],
  dashboardHref,
  counts = {},
  profile,
  actions = [],
  onNavigate,
}) {
  const location = useLocation();
  const [closed, setClosed] = useState({});

  const isActive = (href) =>
    location.pathname === href ||
    (href !== dashboardHref && location.pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col px-2.5 py-[11px] text-[11.5px] leading-[1.45] text-ink">
      <div className="mb-[9px] flex shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-white p-2">
        <Logo size={32} />
        <div className="flex min-w-0 flex-col leading-[1.35]">
          <span className="truncate text-[11px] font-semibold text-muted">{portalLabel}</span>
          <strong className="truncate text-[13px] font-semibold">Autonex</strong>
        </div>
      </div>

      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((group, index) => {
          if (!group.items.length) return null;
          const isOpen = !closed[group.id];
          return (
            <div key={group.id} className={`shrink-0 ${index > 0 ? "mt-1.5 border-t border-line pt-[5px]" : ""}`}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setClosed((prev) => ({ ...prev, [group.id]: isOpen }))}
                className="group flex w-full select-none items-center justify-between gap-1.5 rounded-md px-[10px] py-1 text-left font-semibold text-muted hover:text-ink"
              >
                <span className="truncate">{group.title}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-[13px] w-[13px] shrink-0 transition ${
                    isOpen ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : "-rotate-90"
                  }`}
                />
              </button>
              {isOpen && (
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    const count = counts[item.href] || 0;
                    return (
                      <Link
                        key={item.name}
                        to={item.href}
                        title={item.name}
                        aria-current={active ? "page" : undefined}
                        onClick={() => onNavigate?.()}
                        className={`${rowBase} ${active ? rowActive : rowIdle}`}
                      >
                        <Icon className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />
                        <span className="min-w-0 truncate">{item.name}</span>
                        {count > 0 && (
                          <span
                            className={`ml-auto shrink-0 rounded-xl px-1.5 text-[11px] font-semibold leading-5 ${
                              active ? "bg-white text-brand-dark" : "border border-line bg-white text-ink"
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <Link
        to={profile.href}
        onClick={() => onNavigate?.()}
        title="View profile"
        aria-current={isActive(profile.href) ? "page" : undefined}
        className="group mt-1.5 flex shrink-0 items-center gap-[9px] border-t border-line px-[5px] pb-2.5 pt-[11px]"
      >
        <span className="relative shrink-0">
          <UserAvatar
            src={profile.avatarUrl}
            name={profile.name}
            rounded="rounded-xl"
            fallbackClassName="!border-transparent !bg-brand !font-semibold !text-white"
          />
          <i className="absolute -bottom-[3px] -right-[3px] h-[11px] w-[11px] rounded-full border-2 border-canvas bg-[#12A07F]" />
        </span>
        <span className="flex min-w-0 flex-col leading-[1.35]">
          <strong className="truncate text-[12.5px] font-semibold group-hover:text-brand-dark">{profile.name}</strong>
          <span className="truncate text-muted">{profile.roleLabel}</span>
        </span>
      </Link>

      <div className="flex shrink-0 gap-1.5">
        {actions.filter(Boolean).map(({ label, icon: Icon, to, onClick }) =>
          to ? (
            <Link
              key={label}
              to={to}
              title={label}
              aria-label={label}
              onClick={() => onNavigate?.()}
              className={`${actionBase} ${isActive(to) ? actionActive : actionIdle}`}
            >
              <Icon strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              onClick={onClick}
              className={`${actionBase} border-line bg-white text-ink-soft hover:border-rose-200 hover:bg-rose-50 hover:text-[#A3142D]`}
            >
              <Icon strokeWidth={2} aria-hidden="true" />
            </button>
          ),
        )}
      </div>
    </div>
  );
}
