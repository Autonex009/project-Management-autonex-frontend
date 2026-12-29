/* eslint-disable react/prop-types */
import { ArrowLeftRight, LogOut, User } from "lucide-react";
import { getPmNavigationGroups } from "../config/pmNavigation";
import SidebarShell from "./SidebarShell";

const ROLE_LABELS = {
  admin: "Admin",
  hr: "HR",
  pm: "Project Manager",
  team_lead: "Team Lead",
  employee: "Employee",
};

const SWITCH_TARGETS = {
  admin: { label: "Switch to Admin", to: "/admin/dashboard" },
  hr: { label: "Switch to HR", to: "/hr/dashboard" },
};

export default function PMSidebar({ user = {}, account, role: roleProp, onNavigate, onLogout }) {
  const currentUser = account || user;

  const userEmail = (currentUser?.email || "").toLowerCase();
  const canManageCanteen = Boolean(
    currentUser?.can_manage_canteen_menu || userEmail === "jadhavashish061@gmail.com",
  );

  const userRole = currentUser?.role || roleProp || "pm";
  const roleLabel =
    ROLE_LABELS[userRole] || userRole.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const switchTo = SWITCH_TARGETS[userRole] || { label: "Switch to Employee", to: "/employee/dashboard" };

  return (
    <SidebarShell
      portalLabel="PM PORTAL"
      dashboardHref="/pm/dashboard"
      groups={getPmNavigationGroups({ canManageCanteen })}
      profile={{
        href: "/pm/profile",
        name: currentUser?.name || currentUser?.email?.split("@")[0] || "PM",
        roleLabel,
        avatarUrl: currentUser?.avatar_url,
      }}
      actions={[
        { ...switchTo, icon: ArrowLeftRight },
        { label: "My Profile", icon: User, to: "/pm/profile" },
        { label: "Sign Out", icon: LogOut, onClick: onLogout },
      ]}
      onNavigate={onNavigate}
    />
  );
}
