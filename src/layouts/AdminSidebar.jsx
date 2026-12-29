/* eslint-disable react/prop-types */
import { ArrowLeftRight, LogOut, Settings } from "lucide-react";
import { adminNavigationGroups } from "../config/navigation";
import SidebarShell from "./SidebarShell";

const roleLabelOf = (role) => {
  if (role === "admin") return "Super Admin";
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : "Admin";
};

const AdminSidebar = ({ user = {}, account, pendingSignupCount = 0, onNavigate, onLogout }) => {
  const currentUser = account || user;

  return (
    <SidebarShell
      portalLabel="ADMIN CONTROL"
      dashboardHref="/admin/dashboard"
      groups={adminNavigationGroups.map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.roles || item.roles.includes(user?.role)),
      }))}
      counts={{ "/admin/signup-requests": pendingSignupCount }}
      profile={{
        href: "/admin/profile",
        name: currentUser?.name || currentUser?.email?.split("@")[0] || "Admin",
        roleLabel: roleLabelOf(currentUser?.role),
        avatarUrl: currentUser?.avatar_url,
      }}
      actions={[
        { label: "Switch to HR Portal", icon: ArrowLeftRight, to: "/hr/dashboard" },
        { label: "Company Settings", icon: Settings, to: "/admin/company-settings" },
        { label: "Sign Out", icon: LogOut, onClick: onLogout },
      ]}
      onNavigate={onNavigate}
    />
  );
};

export default AdminSidebar;
