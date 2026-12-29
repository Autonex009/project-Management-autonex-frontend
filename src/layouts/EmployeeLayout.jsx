import { useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../services/api";
import { useBreadcrumbTrail } from "../hooks/useBreadcrumbTrail";
import { usePageDetailTitle } from "../utils/pageDetailTitle";
import EmployeeSidebar from "./EmployeeSidebar";
import PMSidebar from "./PMSidebar";
import AppShellLayout from "../layouts/AppShellLayout";
import CandidateConfirmationPage from "../pages/hr/CandidateConfirmationPage";
import usePageStateStore from "../store/usePageStateStore";
import useScrollStore from "../store/useScrollStore";

const EmployeeLayout = () => {
  const location = useLocation();
  const queryClient = useQueryClient();
  const [user, setUser] = useState({});
  const [role, setRole] = useState("employee");

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Failed to parse user from localStorage", e);
      }
    }
    const savedRole = localStorage.getItem("role");
    if (savedRole) setRole(savedRole);
  }, []);

  const isPm = location.pathname.startsWith("/pm");

  const { data: account } = useQuery({
    queryKey: ["auth-me"],
    queryFn: authApi.me,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (account) {
      const savedUser = localStorage.getItem("user");
      if (savedUser) {
        try {
          const cachedUser = JSON.parse(savedUser);
          if (cachedUser.employee_type !== account.employee_type) {
            const updatedUser = {
              ...cachedUser,
              employee_type: account.employee_type,
              designation: account.designation,
              role: account.role,
            };
            localStorage.setItem("user", JSON.stringify(updatedUser));
            if (account.role) localStorage.setItem("role", account.role);
            window.location.reload();
          } else if (
            cachedUser.designation !== account.designation ||
            cachedUser.role !== account.role
          ) {
            const updatedUser = {
              ...cachedUser,
              designation: account.designation,
              role: account.role,
            };
            localStorage.setItem("user", JSON.stringify(updatedUser));
            if (account.role) localStorage.setItem("role", account.role);
            setUser(updatedUser);
            if (account.role) setRole(account.role);
          }
        } catch (e) {
          console.error("Failed to sync localStorage user profile", e);
        }
      }
    }
  }, [account]);

  // PRESERVE existing Employee logout behaviour
  const handleLogout = () => {
    authApi
      .logout()
      .catch(() => {})
      .finally(() => {
        // Clear persisted page UI state
        usePageStateStore.getState().clearAll();
        useScrollStore.setState({ memory: {}, scrollPositions: {} });

        localStorage.removeItem("user");
        localStorage.removeItem("role");
        queryClient.clear();
        window.location.href = isPm ? "/login/pm" : "/login/employee";
      });
  };

  const prefix = isPm ? "/pm" : "/employee";

  const userEmail = (account?.email || user?.email || "").toLowerCase();
  const canManageCanteen = Boolean(
    account?.can_manage_canteen_menu ||
    user?.can_manage_canteen_menu ||
    userEmail === "jadhavashish061@gmail.com"
  );

  const navItems = isPm
    ? [
        { to: `${prefix}/dashboard`, label: "Dashboard" },
        { to: `${prefix}/projects`, label: "Organizations" },
        { to: `${prefix}/sub-projects`, label: "Projects" },
        { to: `${prefix}/analytics`, label: "Analytics" },
        { to: `${prefix}/allocations`, label: "Allocations" },
        { to: `${prefix}/my-team`, label: "My Team" },
        { to: `${prefix}/team-checkins`, label: "Team Check-ins" },
        { to: `${prefix}/performance`, label: "Performance" },
        { to: `${prefix}/self-evaluation`, label: "Self Evaluation" },
        // Temporarily disabled: { to: `${prefix}/leaderboard`, label: "Leaderboard" },
        { to: `${prefix}/leaves`, label: "Team Leaves" },
        { to: `${prefix}/my-leaves`, label: "My Leaves" },
        { to: `${prefix}/side-projects`, label: "Side Projects" },
        { to: `${prefix}/guidelines`, label: "Guidelines" },
        { to: `${prefix}/referrals`, label: "Referrals" },
        { to: `${prefix}/onboarding`, label: "My Onboarding" },
        { to: `${prefix}/onboarding-mentor`, label: "Mentorship" },
        { to: `${prefix}/training-development`, label: "Training & Development" },
        { to: `${prefix}/profile`, label: "Profile" },
        ...(canManageCanteen ? [{ to: `${prefix}/lunch-menu`, label: "Lunch Menu" }] : []),
      ]
    : [
        { to: `${prefix}/dashboard`, label: "Dashboard" },
        { to: `${prefix}/projects`, label: "My Projects" },
        { to: `${prefix}/self-evaluation`, label: "Self Evaluation" },
        // Temporarily disabled: { to: `${prefix}/leaderboard`, label: "Leaderboard" },
        { to: `${prefix}/leaves`, label: "Leaves" },
        { to: `${prefix}/side-projects`, label: "Side Projects" },
        { to: `${prefix}/guidelines`, label: "Guidelines" },
        { to: `${prefix}/referrals`, label: "Referrals" },
        { to: `${prefix}/company-info`, label: "Company Info" },
        { to: `${prefix}/onboarding`, label: "Onboarding" },
        { to: `${prefix}/assessments`, label: "My Assessments" },
        { to: `${prefix}/profile`, label: "Profile" },
        ...(canManageCanteen ? [{ to: `${prefix}/lunch-menu`, label: "Lunch Menu" }] : []),
      ];

  const resolveCrumb = (pathname) => {
    if (pathname.startsWith("/pm/analytics/"))
      return { name: "Analytics", key: "pm-analytics-detail", isDetail: true };
    if (pathname.startsWith("/pm/my-team/"))
      return { name: "Employee", key: "pm-myteam-detail", isDetail: true };
    if (pathname.endsWith("/profile"))
      return { name: "Profile", key: `${prefix}/profile` };
    const item = navItems.find((n) => n.to === pathname);
    if (item) return { name: item.label, key: pathname };
    if (/\/onboarding\/[^/]+$/.test(pathname))
      return { name: "Module", key: "onboarding-module", isDetail: true };
    return { name: "Dashboard", key: `${prefix}/dashboard` };
  };

  const rawBreadcrumbTrail = useBreadcrumbTrail(resolveCrumb);
  const detailTitle = usePageDetailTitle();

  let breadcrumbTrail = detailTitle
    ? rawBreadcrumbTrail.map((c) =>
        c.key === "pm-analytics-detail" ||
        c.key === "pm-myteam-detail" ||
        c.key === "onboarding-module"
          ? { ...c, name: detailTitle }
          : c,
      )
    : rawBreadcrumbTrail;

  const isEmployeeDetail =
    breadcrumbTrail[breadcrumbTrail.length - 1]?.key === "pm-myteam-detail";
  const hasEmployeesParent = breadcrumbTrail.some((c) => c.key === "/pm/my-team");

  if (isEmployeeDetail && !hasEmployeesParent) {
    breadcrumbTrail = [
      { key: "/pm/my-team", name: "My Team", path: "/pm/my-team" },
      breadcrumbTrail[breadcrumbTrail.length - 1],
    ];
  }

  return (
    <>
      <CandidateConfirmationPage />
      <AppShellLayout
        storageKeyPrefix={isPm ? "pm" : "employee"}
        SidebarComponent={isPm ? PMSidebar : EmployeeSidebar}
        sidebarProps={{
          user,
          account,
          role,
          isPm,
          onLogout: handleLogout,
        }}
        breadcrumbTrail={breadcrumbTrail}
        homeHref={`${prefix}/dashboard`}
        filterDashboardCrumb={false}
        normalizeLightMode={false}
        // chatRole omitted → <ChatWidget /> with no role (same as today)
        contentWrapperClass="w-full h-full"
        sidebarWidth={isPm ? undefined : 193}
      />
    </>
  );
};

export default EmployeeLayout;