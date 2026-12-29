/* eslint-disable react/prop-types */
import { ArrowLeftRight, LogOut, User } from "lucide-react";
import { getEmployeeNavigationGroups } from "../config/employeeNavigation";
import SidebarShell from "./SidebarShell";

const ROLE_LABELS = {
  admin: "Admin",
  hr: "HR",
  pm: "Project Manager",
  team_lead: "Team Lead",
  employee: "Employee",
};

// Staff with an elevated role can hop back to their own portal.
const SWITCH_TARGETS = {
  admin: { label: "Switch to Admin", to: "/admin/dashboard" },
  hr: { label: "Switch to HR", to: "/hr/dashboard" },
  pm: { label: "Switch to PM", to: "/pm/dashboard" },
};

const EmployeeSidebar = ({ user = {}, account, role: roleProp, onNavigate, onLogout }) => {
  const currentUser = account || user;

  const userEmail = (currentUser?.email || "").toLowerCase();
  const canManageCanteen = Boolean(
    currentUser?.can_manage_canteen_menu ||
      user?.can_manage_canteen_menu ||
      userEmail === "jadhavashish061@gmail.com",
  );

  const userRole = currentUser?.role || roleProp || "employee";
  const roleLabel =
    ROLE_LABELS[userRole] || userRole.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const switchTo = SWITCH_TARGETS[userRole];

  return (
    <SidebarShell
      portalLabel="EMPLOYEE PORTAL"
      dashboardHref="/employee/dashboard"
      groups={getEmployeeNavigationGroups({ canManageCanteen })}
      profile={{
        href: "/employee/profile",
        name: currentUser?.name || currentUser?.email?.split("@")[0] || "Employee",
        roleLabel,
        avatarUrl: currentUser?.avatar_url,
      }}
      actions={[
        switchTo && { ...switchTo, icon: ArrowLeftRight },
        { label: "My Profile", icon: User, to: "/employee/profile" },
        { label: "Sign Out", icon: LogOut, onClick: onLogout },
      ]}
      onNavigate={onNavigate}
    />
  );
};

export default EmployeeSidebar;
