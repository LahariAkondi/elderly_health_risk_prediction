import { LayoutDashboard, Users, UserPlus, ClipboardPlus, History, FileText, Settings } from "lucide-react";

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Patients",
    items: [
      {
        to: "/patients",
        label: "All patients",
        icon: Users,
        // Stay highlighted on profile and edit pages, but not on registration.
        isActive: (path) => path.startsWith("/patients") && path !== "/patients/new",
      },
      { to: "/patients/new", label: "Register patient", icon: UserPlus },
    ],
  },
  {
    label: "Assessments",
    items: [
      { to: "/assessments/new", label: "New assessment", icon: ClipboardPlus },
      { to: "/assessments", label: "History", icon: History, end: true },
      { to: "/reports", label: "Reports", icon: FileText },
    ],
  },
];

export const NAV_FOOTER = [{ to: "/settings", label: "Settings", icon: Settings }];
