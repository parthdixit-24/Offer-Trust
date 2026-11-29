"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  UserPlus,
  Check,
  Ban,
  Globe,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { SmartAssistantPanel } from "@/components/assistant/SmartAssistantPanel";
import { formatDate, formatINR } from "@/lib/utils";

interface OrgData {
  id: string;
  name: string;
  website: string;
  primaryDomain: string;
  industry: string;
  companySize: string;
  verificationStatus: string;
  verifiedAt: string | null;
  domains: Array<{ id: string; domain: string; verified: boolean }>;
  memberships: Array<{
    id: string;
    roleInOrg: string;
    designation: string | null;
    status: string;
    user: {
      email: string;
      profile?: { fullName: string } | null;
    };
  }>;
}

interface OrgOffer {
  id: string;
  offerRef: string;
  candidateName: string;
  status: string;
  versions: Array<{ jobTitle: string; annualRecurringCtc: number; issueDate: string }>;
}

export default function CompanyOverviewPage() {
  const { pushToast } = useToast();
  const [org, setOrg] = useState<OrgData | null>(null);
  const [offers, setOffers] = useState<OrgOffer[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteDesignation, setInviteDesignation] = useState("HR Recruiter");
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgRes, offRes] = await Promise.all([
        fetch("/api/organizations"),
        fetch("/api/offers"),
      ]);
      if (orgRes.ok) {
        const d = await orgRes.json();
        setOrg(d.organizations?.[0] || null);
      }
      if (offRes.ok) {
        const o = await offRes.json();
        setOffers(o.offers || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadData();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    const res = await fetch("/api/organizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "INVITE_HR",
        organizationId: org.id,
        email: inviteEmail,
        designation: inviteDesignation,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setGeneratedToken(d.rawToken);
      setInviteEmail("");
      pushToast({
        type: "success",
        title: "Single-use HR invitation created",
        description: "Share the generated token securely with your HR team member.",
      });
    } else {
      pushToast({ type: "error", title: d.error || "Invite failed" });
    }
  };

  const updateMembership = async (
    membershipId: string,
    status: "APPROVED" | "SUSPENDED"
  ) => {
    if (!org) return;
    const res = await fetch("/api/organizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_MEMBERSHIP",
        organizationId: org.id,
        membershipId,
        status,
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Membership ${status.toLowerCase()}` });
      loadData();
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  if (!org) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-sm">
        No organization profile linked to this account.
      </div>
    );
  }

  const chartData = [
    { name: "Issued", count: offers.filter((o) => o.status === "ISSUED").length },
    { name: "Accepted", count: offers.filter((o) => o.status === "ACCEPTED").length },
    { name: "Draft", count: offers.filter((o) => o.status === "DRAFT").length },
    { name: "Revoked", count: offers.filter((o) => o.status === "REVOKED").length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{org.name}</h1>
            <StatusBadge status={org.verificationStatus} />
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {org.industry} • {org.companySize} employees •{" "}
            {org.verificationStatus === "VERIFIED"
              ? `Manually reviewed & verified (${formatDate(org.verifiedAt)})`
              : "Awaiting Platform Administrator review"}
          </p>
        </div>
      </div>

      {/* Domains */}
      <SmartAssistantPanel />
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
        <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
          <Globe className="h-4 w-4 text-[#2563EB]" /> Verified Corporate Domains
        </h2>
        <div className="flex flex-wrap gap-2">
          {org.domains.map((d) => (
            <span
              key={d.id}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-mono"
            >
              @{d.domain}
              <StatusBadge status={d.verified ? "VERIFIED" : "PENDING"} />
            </span>
          ))}
        </div>
      </div>

      {/* Team Management */}
      <div id="team" className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-5">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Building2 className="h-5 w-5 text-[#0D9488]" /> HR Team & Invitations
        </h2>

        <form onSubmit={handleInvite} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold mb-1">Invite HR Email</label>
            <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="recruiter@company.in" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div className="w-48">
            <label className="block text-xs font-semibold mb-1">Designation</label>
            <input type="text" required value={inviteDesignation} onChange={(e) => setInviteDesignation(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700">
            <UserPlus className="h-4 w-4" /> Generate Single-Use Invite
          </button>
        </form>

        {generatedToken && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs">
            <p className="font-bold text-emerald-800 dark:text-emerald-200">
              Single-Use Invitation Token (expires in 7 days):
            </p>
            <code className="block mt-1 font-mono select-all text-emerald-900 dark:text-emerald-100">
              {generatedToken}
            </code>
          </div>
        )}

        <div className="space-y-2.5">
          {org.memberships.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{m.user.profile?.fullName || m.user.email}</span>
                  <StatusBadge status={m.status} />
                </div>
                <p className="text-[var(--text-secondary)]">
                  {m.user.email} • {m.designation || m.roleInOrg}
                </p>
              </div>
              {m.roleInOrg !== "COMPANY_ADMIN" && (
                <div className="flex gap-2">
                  {m.status !== "APPROVED" && (
                    <button type="button" onClick={() => updateMembership(m.id, "APPROVED")} className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white">
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {m.status === "APPROVED" && (
                    <button type="button" onClick={() => updateMembership(m.id, "SUSPENDED")} className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white">
                      <Ban className="h-3.5 w-3.5" /> Suspend
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Analytics */}
      <div id="analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm">
          <h2 className="text-base font-bold flex items-center gap-2 mb-4">
            <BarChart3 className="h-5 w-5 text-[#2563EB]" /> Offer Lifecycle Analytics
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold">Recent Organization Offers ({offers.length})</h2>
          {offers.slice(0, 5).map((o) => (
            <div key={o.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-3 text-xs border border-[var(--border-color)]">
              <div>
                <span className="font-mono font-bold text-[#2563EB]">{o.offerRef}</span>
                <p className="font-semibold">{o.candidateName} — {o.versions[0]?.jobTitle}</p>
              </div>
              <div className="text-right">
                <StatusBadge status={o.status} />
                <p className="mt-1 font-semibold">{formatINR(o.versions[0]?.annualRecurringCtc)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
