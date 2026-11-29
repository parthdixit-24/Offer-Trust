import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell, NavItem } from "@/components/dashboard/DashboardShell";
import {
  ShieldAlert,
  Building2,
  FileWarning,
  Scale,
  History,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login/admin");
  if (ctx.user.role !== "PLATFORM_ADMIN") redirect("/");

  const navItems: NavItem[] = [
    { href: "/dashboard/admin", label: "Platform Overview", icon: <ShieldAlert className="h-4 w-4" /> },
    { href: "/dashboard/admin#orgs", label: "Company Verification", icon: <Building2 className="h-4 w-4" /> },
    { href: "/dashboard/admin#fraud", label: "Fraud Cases", icon: <FileWarning className="h-4 w-4" /> },
    { href: "/dashboard/admin#registry", label: "Registry & Appeals", icon: <Scale className="h-4 w-4" /> },
    { href: "/dashboard/admin#audit", label: "Audit Trail Integrity", icon: <History className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      roleLabel="Platform Administrator"
      userEmail={ctx.user.email}
      userName={ctx.user.profile?.fullName ?? ctx.user.email}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
