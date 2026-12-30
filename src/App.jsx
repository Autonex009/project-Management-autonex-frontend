/* eslint-disable react/prop-types */
import React, { Suspense, lazy, useState, useEffect, useRef } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import StackedToaster from "./components/ui/Toast";
import ProtectedRoute, { useAuth } from "./routes/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import ForcePasswordChangeModal from "./components/ForcePasswordChangeModal";
import DailyCheckInModal from "./components/checkin/DailyCheckInModal";
import useRightDragTableScroll from "./hooks/useRightDragTableScroll";

// Layouts
import AdminLayout from "./layouts/AdminLayout";
import HRLayout from "./layouts/HRLayout";
import EmployeeLayout from "./layouts/EmployeeLayout";
import AdminLogin from "./pages/auth/AdminLogin";
import EmployeeLogin from "./pages/auth/EmployeeLogin";
import PMLogin from "./pages/auth/PMLogin";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

// Lazy Loaded Pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AnalyticsDashboard = lazy(() => import("./pages/AnalyticsDashboard"));
const EmployeesPage = lazy(() => import("./pages/EmployeesPage"));
const ChangeLogPage = lazy(() => import("./pages/ChangeLogPage"));
const SubProjectsPage = lazy(() => import("./pages/ProjectsPage"));
const AllocationsPage = lazy(() => import("./pages/AllocationsPage"));
const LeavesPage = lazy(() => import("./pages/LeavesPage"));
const InternshipsPage = lazy(() => import("./pages/InternshipsPage"));
const ProjectsPage = lazy(() => import("./pages/ParentProjectsPage"));

// Employee & PM Dashboards
const EmployeeDashboard = lazy(
  () => import("./pages/employee/EmployeeDashboard"),
);
const PMDashboard = lazy(() => import("./pages/pm/PMDashboard"));
const GuidelinesPage = lazy(() => import("./pages/guidelines/GuidelinesPage"));
const MyTeamPage = lazy(() => import("./pages/pm/MyTeamPage"));
const TeamCheckInsPage = lazy(() => import("./pages/pm/TeamCheckInsPage"));
const PerformanceReviewsPage = lazy(
  () => import("./pages/pm/PerformanceReviewsPage"),
);
const AdminPerformancePage = lazy(
  () => import("./pages/admin/AdminPerformancePage"),
);
// Temporarily disabled: const LeaderboardPage = lazy(
//   () => import("./pages/admin/LeaderboardPage"),
// );
const SelfEvaluationPage = lazy(
  () => import("./pages/employee/SelfEvaluationPage"),
);

// Scoped Pages
const PMMyLeavesPage = lazy(() => import("./pages/pm/PMMyLeavesPage"));
const EmployeeProjectsPage = lazy(
  () => import("./pages/employee/EmployeeProjectsPage"),
);
const EmployeeLeavesPage = lazy(
  () => import("./pages/employee/EmployeeLeavesPage"),
);
const EmployeeGuidelinesPage = lazy(
  () => import("./pages/employee/EmployeeGuidelinesPage"),
);
const SideProjectsPage = lazy(
  () => import("./pages/employee/SideProjectsPage"),
);
const ProfilePage = lazy(() => import("./pages/employee/ProfilePage"));
const SignupRequestsPage = lazy(() => import("./pages/SignupRequestsPage"));
const EmployeeSignupPage = lazy(() => import("./pages/EmployeeSignupPage"));
const ReferralsPage = lazy(() => import("./pages/ReferralsPage"));
const PayrollTabs = lazy(() => import("./pages/PayrollTabs"));
const WeeklyCompensationPage = lazy(
  () => import("./pages/WeeklyCompensationPage"),
);
const EmployeeReferralsPage = lazy(
  () => import("./pages/employee/EmployeeReferralsPage"),
);
const CompanyInfoPage = lazy(() => import("./pages/employee/CompanyInfoPage"));
const EmployeeCanteenMenuPage = lazy(
  () => import("./pages/employee/EmployeeCanteenMenuPage"),
);
const OnboardingDashboard = lazy(
  () => import("./pages/employee/OnboardingDashboard"),
);
const ModuleView = lazy(() => import("./pages/employee/ModuleView"));
const CandidateExamPage = lazy(
  () => import("./pages/employee/CandidateExamPage"),
);
const EmployeeAssessmentsPage = lazy(
  () => import("./pages/employee/EmployeeAssessmentsPage"),
);
const PMTrainingDevelopmentPage = lazy(
  () => import("./pages/pm/PMTrainingDevelopmentPage"),
);
const NewlyOnboardedPage = lazy(() => import("./pages/NewlyOnboardedPage"));
const PMMentorshipPage = lazy(() => import("./pages/pm/PMMentorshipPage"));
// const PMOnboardingDashboard = lazy(() => import('./pages/pm/PMOnboardingDashboard'));
const AdminModulesList = lazy(() => import("./pages/admin/AdminModulesList"));
const AdminAssessmentsPage = lazy(() => import("./pages/admin/AdminAssessmentsPage"));
const AdminOverallReportsPage = lazy(() => import("./pages/admin/AdminOverallReportsPage"));
const AdminModulesBuilder = lazy(
  () => import("./pages/admin/AdminModulesBuilder"),
);
// const AdminTeamPage = lazy(() => import('./pages/admin/AdminTeamPage'));
const AdminReportsPage = lazy(() => import("./pages/admin/AdminReportsPage"));
const AdminCompanySettingsPage = lazy(
  () => import("./pages/admin/AdminCompanySettingsPage"),
);
const AdminCheckInsPage = lazy(() => import("./pages/admin/AdminCheckInsPage"));

// HR Routes
const HRDashboard = lazy(() => import("./pages/hr/HRDashboard"));
const OnboardingPipelinePage = lazy(() => import("./pages/hr/OnboardingPipelinePage"));
const CandidateConfirmationPage = lazy(() => import("./pages/hr/CandidateConfirmationPage"));
// const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));

const CanteenManagerRoute = ({ children }) => {
  const { user } = useAuth();
  const email = (user?.email || "").toLowerCase();
  const isCanteenManager = Boolean(
    user?.can_manage_canteen_menu ||
    email === "jadhavashish061@gmail.com"
  );
  if (!isCanteenManager) {
    return <Navigate to="/employee/dashboard" replace />;
  }
  return children;
};

function App() {
  useRightDragTableScroll();

  // Per-request QueryClient: created once per component-tree mount. On the
  // server, module memory is shared across all concurrent requests, so a
  // module-scope client would leak one visitor's cached data into another's
  // response. useState(() => ...) gives each request/mount its own instance.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
            retry: 1,
            staleTime: 1000 * 30, // 30 seconds default freshness (down from 5 minutes)
          },
        },
      }),
  );

  const location = useLocation();
  const prevPortal = useRef(location.pathname.split('/')[1]);

  useEffect(() => {
    const currentPortal = location.pathname.split('/')[1];
    const trackedPortals = ['admin', 'pm', 'hr', 'employee'];
    
    if (
      trackedPortals.includes(currentPortal) && 
      trackedPortals.includes(prevPortal.current) && 
      currentPortal !== prevPortal.current
    ) {
      // Clear the cache when jumping between portals to force a fresh fetch
      // with the newly injected X-Role-View header context.
      queryClient.clear();
    }
    prevPortal.current = currentPortal;
  }, [location.pathname, queryClient]);

  // Handle silent token expiration / 401 Unauthorized across all background queries
  useEffect(() => {
    const handleUnauthorized = () => {
      queryClient.clear();
      const portal = location.pathname.split("/")[1];
      if (portal === "admin") {
        window.location.href = "/login/admin";
      } else if (portal === "pm") {
        window.location.href = "/login/pm";
      } else {
        window.location.href = "/login/employee";
      }
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [queryClient, location.pathname]);

  // Catch Vite chunk hash mismatches on redeployment and auto-reload once cleanly
  useEffect(() => {
    // Clear retry flag on fresh successful mount after 10s
    const timer = setTimeout(() => {
      sessionStorage.removeItem("chunk_reload_retry");
    }, 10000);

    const attemptReload = (msg) => {
      const isChunkError =
        msg?.includes("Failed to fetch dynamically imported module") ||
        msg?.includes("Importing a module script failed") ||
        msg?.includes("error loading dynamically imported module");
      if (isChunkError) {
        const hasReloaded = sessionStorage.getItem("chunk_reload_retry");
        if (!hasReloaded) {
          sessionStorage.setItem("chunk_reload_retry", "true");
          window.location.reload();
        }
      }
    };

    const handleError = (e) => attemptReload(e?.message);
    const handleRejection = (e) => attemptReload(e?.reason?.message || String(e?.reason));

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return (
    <ErrorBoundary>
      <div suppressHydrationWarning>
        <QueryClientProvider client={queryClient}>
          <StackedToaster />
          <ForcePasswordChangeModal />
          <DailyCheckInModal />
          <Suspense fallback={null}>
            <Routes>
              {/* Public Auth Routes */}
              <Route path="/login/admin" element={<AdminLogin />} />
              <Route path="/login/employee" element={<EmployeeLogin />} />
              <Route path="/login/pm" element={<PMLogin />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/employee-signup" element={<EmployeeSignupPage />} />
              <Route
                path="/login"
                element={<Navigate to="/login/admin" replace />}
              />

              {/* Protected Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={["admin", "hr"]}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="analytics" element={<AnalyticsDashboard />} />
                <Route
                  path="analytics/:mainProjectId"
                  element={<AnalyticsDashboard />}
                />
                {/* Organizations page removed on admin — redirect to Projects */}
                <Route
                  path="projects"
                  element={<Navigate to="/admin/sub-projects" replace />}
                />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="employees/:id" element={<EmployeeDashboard />} />
                <Route path="change-log" element={<ChangeLogPage />} />
                {/* Temporarily disabled: <Route path="leaderboard" element={<LeaderboardPage />} /> */}
                <Route path="leaderboard" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="sub-projects" element={<SubProjectsPage />} />
                <Route path="allocations" element={<AllocationsPage />} />
                <Route path="leaves" element={<LeavesPage />} />
                <Route path="internships" element={<InternshipsPage />} />
                <Route path="checkins" element={<AdminCheckInsPage />} />
                <Route path="performance" element={<AdminPerformancePage />} />
                <Route path="signup-requests" element={<SignupRequestsPage />} />
                <Route path="payroll" element={<PayrollTabs />} />
                <Route
                  path="weekly-compensation"
                  element={<WeeklyCompensationPage />}
                />
                <Route path="referrals" element={<ReferralsPage />} />
                <Route path="guidelines" element={<GuidelinesPage />} />
                <Route path="modules" element={<AdminModulesList />} />
                <Route path="training-modules" element={<AdminModulesList />} />
                <Route path="training-development" element={<AdminModulesList />} />
                <Route path="modules/new" element={<AdminModulesBuilder />} />
                <Route path="assessments" element={<AdminAssessmentsPage />} />
                <Route path="training-reports" element={<AdminOverallReportsPage />} />
                {/* <Route path="onboarding-team" element={<AdminTeamPage />} /> */}
                <Route path="onboarding-reports" element={<AdminReportsPage />} />
                <Route path="newly-onboarded" element={<Navigate to="/hr/newly-onboarded" replace />} />
                <Route
                  path="company-settings"
                  element={<AdminCompanySettingsPage />}
                />
                <Route path="profile" element={<ProfilePage />} />
                {/* <Route path="onboarding-analytics" element={<AdminAnalyticsPage />} /> */}
              </Route>

              {/* Protected HR Routes */}
              <Route
                path="/hr"
                element={
                  <ProtectedRoute allowedRoles={["admin", "hr"]}>
                    <HRLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/hr/dashboard" replace />} />
                <Route path="dashboard" element={<HRDashboard />} />
                <Route path="onboarding-pipeline" element={<OnboardingPipelinePage />} />
                <Route path="newly-onboarded" element={<NewlyOnboardedPage />} />
                <Route path="signup-requests" element={<SignupRequestsPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="leaves" element={<LeavesPage />} />
                <Route path="internships" element={<InternshipsPage />} />
                <Route path="performance" element={<AdminPerformancePage />} />
                <Route
                  path="weekly-compensation"
                  element={<WeeklyCompensationPage />}
                />
                <Route path="activity-log" element={<ChangeLogPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Root Redirect */}
              <Route
                path="/"
                element={<Navigate to="/admin/dashboard" replace />}
              />

              {/* Protected Employee Routes */}
              <Route
                path="/employee"
                element={
                  <ProtectedRoute allowedRoles={["employee"]}>
                    <EmployeeLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="confirmation-mockup" element={<CandidateConfirmationPage />} />
                <Route
                  index
                  element={<Navigate to="/employee/dashboard" replace />}
                />
                <Route path="dashboard" element={<EmployeeDashboard />} />
                <Route path="projects" element={<EmployeeProjectsPage />} />
                {/* Temporarily disabled: <Route path="leaderboard" element={<LeaderboardPage />} /> */}
                <Route path="leaderboard" element={<Navigate to="/employee/dashboard" replace />} />
                <Route path="leaves" element={<EmployeeLeavesPage />} />
                <Route path="self-evaluation" element={<SelfEvaluationPage />} />
                <Route path="side-projects" element={<SideProjectsPage />} />
                <Route path="guidelines" element={<EmployeeGuidelinesPage />} />
                <Route path="referrals" element={<EmployeeReferralsPage />} />
                <Route path="company-info" element={<CompanyInfoPage />} />
                <Route path="onboarding" element={<OnboardingDashboard />} />
                <Route path="onboarding/:moduleId" element={<ModuleView />} />
                <Route path="assessments" element={<EmployeeAssessmentsPage />} />
                <Route
                  path="lunch-menu"
                  element={
                    <CanteenManagerRoute>
                      <EmployeeCanteenMenuPage />
                    </CanteenManagerRoute>
                  }
                />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Protected PM Routes. Team leads live here too: same pages, same
              layout, view-only. The backend decides what they may act on
              (services/project_scope.py). */}
              <Route
                path="/pm"
                element={
                  <ProtectedRoute allowedRoles={["pm", "hr", "team_lead"]}>
                    <EmployeeLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/pm/dashboard" replace />} />
                <Route path="dashboard" element={<PMDashboard />} />
                <Route path="analytics" element={<AnalyticsDashboard />} />
                <Route
                  path="analytics/:mainProjectId"
                  element={<AnalyticsDashboard />}
                />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="sub-projects" element={<SubProjectsPage />} />
                {/* Temporarily disabled: <Route path="leaderboard" element={<LeaderboardPage />} /> */}
                <Route path="leaderboard" element={<Navigate to="/pm/dashboard" replace />} />
                <Route path="allocations" element={<AllocationsPage />} />
                <Route path="my-team" element={<MyTeamPage />} />
                <Route path="my-team/:id" element={<EmployeeDashboard />} />
                <Route path="team-checkins" element={<TeamCheckInsPage />} />
                <Route
                  path="weekly-compensation"
                  element={<WeeklyCompensationPage />}
                />
                <Route path="performance" element={<PerformanceReviewsPage />} />
                <Route path="self-evaluation" element={<SelfEvaluationPage />} />
                <Route path="leaves" element={<LeavesPage />} />
                <Route path="my-leaves" element={<PMMyLeavesPage />} />
                <Route path="internships" element={<InternshipsPage readOnly />} />
                <Route path="side-projects" element={<SideProjectsPage />} />
                <Route path="guidelines" element={<GuidelinesPage />} />
                <Route path="referrals" element={<EmployeeReferralsPage />} />
                <Route path="onboarding" element={<OnboardingDashboard />} />
                <Route path="onboarding/:moduleId" element={<ModuleView />} />
                <Route path="onboarding-mentor" element={<PMMentorshipPage />} />
                <Route
                  path="training-development"
                  element={<PMTrainingDevelopmentPage />}
                />
                <Route
                  path="lunch-menu"
                  element={
                    <CanteenManagerRoute>
                      <EmployeeCanteenMenuPage />
                    </CanteenManagerRoute>
                  }
                />
                <Route
                  path="newly-onboarded"
                  element={<Navigate to="/pm/onboarding-mentor" replace />}
                />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Protected Candidate Proctored Assessment Room */}
              <Route
                path="/assessments/:enrollmentId/take"
                element={
                  <ProtectedRoute allowedRoles={["employee", "pm", "team_lead", "hr", "admin"]}>
                    <CandidateExamPage />
                  </ProtectedRoute>
                }
              />

              {/* Catch all */}
              <Route path="*" element={<Navigate to="/login/admin" replace />} />
            </Routes>
          </Suspense>
        </QueryClientProvider>
      </div>
    </ErrorBoundary>
  );
}

export default App;
