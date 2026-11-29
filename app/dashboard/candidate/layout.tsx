import React from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { DashboardShell, NavItem } from "@/components/dashboard/DashboardShell";
import {
  LayoutDashboard,
  Upload,
  FileCheck2,
  Lock,
  FolderLock,
  Share2,
  Award,
  Scale,
  ShieldAlert,
  Calendar,
  Building2,
  UserCheck,
  AlertOctagon,
  Shield,
  HelpCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CandidateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login/candidate");
  if (ctx.user.role !== "CANDIDATE") redirect("/");

  const navItems: NavItem[] = [
    { href: "/dashboard/candidate", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/dashboard/candidate/upload", label: "Verify Offer", icon: <Upload className="h-4 w-4" /> },
    { href: "/dashboard/candidate/vault-files", label: "Secure Vault", icon: <FolderLock className="h-4 w-4" /> },
    { href: "/dashboard/candidate/vault", label: "Compensation Vault", icon: <Lock className="h-4 w-4" /> },
    { href: "/dashboard/candidate/consent", label: "Consent Requests", icon: <UserCheck className="h-4 w-4" /> },
    { href: "/dashboard/candidate/shared", label: "Shared Documents", icon: <Share2 className="h-4 w-4" /> },
    { href: "/dashboard/candidate/passport", label: "Career Passport", icon: <Award className="h-4 w-4" /> },
    { href: "/dashboard/candidate/compare", label: "Compare Offers", icon: <Scale className="h-4 w-4" /> },
    { href: "/dashboard/candidate/scam-check", label: "Scam Check", icon: <ShieldAlert className="h-4 w-4" /> },
    { href: "/dashboard/candidate/timeline", label: "Recruitment Timeline", icon: <Calendar className="h-4 w-4" /> },
    { href: "/dashboard/candidate/companies", label: "Verified Companies", icon: <Building2 className="h-4 w-4" /> },
    { href: "/dashboard/candidate/fraud", label: "Report Fraud", icon: <AlertOctagon className="h-4 w-4" /> },
    { href: "/dashboard/candidate/security", label: "Security Center", icon: <Shield className="h-4 w-4" /> },
    { href: "/verify", label: "Public QR Verify", icon: <FileCheck2 className="h-4 w-4" /> },
    { href: "/help", label: "Help & Awareness", icon: <HelpCircle className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      roleLabel="Candidate Portal"
      userEmail={ctx.user.email}
      userName={ctx.user.profile?.fullName ?? ctx.user.email}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
