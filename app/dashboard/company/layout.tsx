import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell, NavItem } from "@/components/dashboard/DashboardShell";
import { Building2, Users, BarChart3, FolderLock, Shield } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login/company");
  if (ctx.user.role !== "COMPANY_ADMIN") redirect("/");

  const navItems: NavItem[] = [
    { href: "/dashboard/company", label: "Organization Overview", icon: <Building2 className="h-4 w-4" /> },
    { href: "/dashboard/company/vault", label: "Company Secure Vault", icon: <FolderLock className="h-4 w-4" /> },
    { href: "/dashboard/company#team", label: "HR Team & Invites", icon: <Users className="h-4 w-4" /> },
    { href: "/dashboard/company#analytics", label: "Offer Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { href: "/dashboard/company/security", label: "Security Center", icon: <Shield className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      roleLabel="Company Admin Portal"
      userEmail={ctx.user.email}
      userName={ctx.user.profile?.fullName ?? ctx.user.email}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
