"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Check, X } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface VerReq {
  id: string;
  claimedCompany: string;
  status: string;
  requestNote: string | null;
  createdAt: string;
  requester: { email: string; profile?: { fullName: string } | null };
}

export default function HrVerificationRequestsPage() {
  const { pushToast } = useToast();
  const [requests, setRequests] = useState<VerReq[]>([]);

  const load = async () => {
    const res = await fetch("/api/verification-requests");
    if (res.ok) {
      const d = await res.json();
      setRequests(d.requests || []);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const respond = async (requestId: string, decision: "CONFIRMED" | "REJECTED") => {
    const res = await fetch("/api/verification-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId,
        decision,
        responseNote: `Reviewed by HR (${decision})`,
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Request ${decision.toLowerCase()}` });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#2563EB]" />
          Candidate Offer Verification Requests
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Confirm or dispute candidate-uploaded offer letters claimed to originate from your organization.
        </p>
      </div>

      <div className="space-y-3">
        {requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-8 text-center text-xs text-[var(--text-secondary)]">
            No pending verification requests for your organization.
          </div>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{r.requester.profile?.fullName || r.requester.email}</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {r.requestNote || "Requested issuer confirmation"} • {formatDateTime(r.createdAt)}
                </p>
              </div>
              {r.status === "PENDING" && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => respond(r.id, "CONFIRMED")} className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white">
                    <Check className="h-3.5 w-3.5" /> Confirm Authentic
                  </button>
                  <button type="button" onClick={() => respond(r.id, "REJECTED")} className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white">
                    <X className="h-3.5 w-3.5" /> Dispute / Fake
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
