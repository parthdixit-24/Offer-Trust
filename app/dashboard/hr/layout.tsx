import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell, NavItem } from "@/components/dashboard/DashboardShell";
import {
  LayoutDashboard,
  FilePlus2,
  ShieldCheck,
  UserCheck,
  AlertOctagon,
  FolderLock,
  Share2,
  Calendar,
  Shield,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HrLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login/hr");
  if (ctx.user.role !== "HR") redirect("/");

  const navItems: NavItem[] = [
    { href: "/dashboard/hr", label: "Overview & Offers", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/dashboard/hr/issue", label: "Issue New Offer", icon: <FilePlus2 className="h-4 w-4" /> },
    { href: "/dashboard/hr/vault", label: "HR Secure Vault", icon: <FolderLock className="h-4 w-4" /> },
    { href: "/dashboard/hr/requests", label: "Verification Requests", icon: <ShieldCheck className="h-4 w-4" /> },
    { href: "/dashboard/hr/consent", label: "Compensation Consent", icon: <UserCheck className="h-4 w-4" /> },
    { href: "/dashboard/hr/shared", label: "Shared Documents", icon: <Share2 className="h-4 w-4" /> },
    { href: "/dashboard/hr/timeline", label: "Recruitment Timeline", icon: <Calendar className="h-4 w-4" /> },
    { href: "/dashboard/hr/fraud", label: "Report Fraud", icon: <AlertOctagon className="h-4 w-4" /> },
    { href: "/dashboard/hr/security", label: "Security Center", icon: <Shield className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      roleLabel="HR Professional Portal"
      userEmail={ctx.user.email}
      userName={ctx.user.profile?.fullName ?? ctx.user.email}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
