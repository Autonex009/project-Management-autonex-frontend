/* eslint-disable react/prop-types */
import { ArrowLeftRight, LogOut, Settings } from "lucide-react";
import { hrNavigation } from "../config/hrNavigation";
import SidebarShell from "./SidebarShell";

const HR_GROUPS = [{ id: "hr", title: "HR Menu", items: hrNavigation }];

const HRSidebar = ({
  user = {},
  account,
  pendingCount = 0,
  pendingSignupCount = 0,
  onNavigate,
  onLogout,
}) => {
  const currentUser = account || user;

  return (
    <SidebarShell
      portalLabel="HR OPERATIONS"
      dashboardHref="/hr/dashboard"
      groups={HR_GROUPS}
      counts={{
        "/hr/onboarding-pipeline": pendingCount,
        "/hr/signup-requests": pendingSignupCount,
      }}
      profile={{
        href: "/hr/profile",
        name: currentUser?.name || currentUser?.email?.split("@")[0] || "HR Admin",
        roleLabel: "HR Operations",
        avatarUrl: currentUser?.avatar_url,
      }}
      actions={[
        { label: "Switch to Admin Portal", icon: ArrowLeftRight, to: "/admin/dashboard" },
        { label: "Company Settings", icon: Settings, to: "/admin/company-settings" },
        { label: "Sign Out", icon: LogOut, onClick: onLogout },
      ]}
      onNavigate={onNavigate}
    />
  );
};

export default HRSidebar;
