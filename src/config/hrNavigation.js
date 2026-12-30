import {
  LayoutGrid,
  UserPlus,
  Workflow,
  Sparkles,
  Users2,
  Calendar,
  Target,
  ShieldCheck,
  CalendarCheck2,
  CalendarClock,
} from "lucide-react";

/**
 * Navigation items for the HR Operations sidebar.
 * Mirrors the modern icon set of config/navigation.js (Admin portal).
 */
export const hrNavigation = [
  { name: "Dashboard", href: "/hr/dashboard", icon: LayoutGrid },
  { name: "Signup Requests", href: "/hr/signup-requests", icon: UserPlus },
  { name: "Onboarding Pipeline", href: "/hr/onboarding-pipeline", icon: Workflow },
  { name: "Newly Onboarded", href: "/hr/newly-onboarded", icon: Sparkles },
  { name: "Employees", href: "/hr/employees", icon: Users2 },
  { name: "Internships", href: "/hr/internships", icon: CalendarClock },
  { name: "Leave Queue", href: "/hr/leaves", icon: Calendar },
  { name: "Performance", href: "/hr/performance", icon: Target },
  { name: "Weekly Comp", href: "/hr/weekly-compensation", icon: CalendarCheck2 },
  { name: "Activity Log", href: "/hr/activity-log", icon: ShieldCheck },
];
