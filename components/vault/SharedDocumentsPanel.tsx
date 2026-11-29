"use client";

import React, { useEffect, useState } from "react";
import { Share2, ShieldOff } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface ShareItem {
  id: string;
  recipientEmail: string | null;
  purpose: string;
  permissionType: string;
  isOneTime: boolean;
  maxAccesses: number | null;
  accessCount: number;
  expiresAt: string;
  revokedAt: string | null;
  file: { id: string; originalName: string; category: string };
}

export function SharedDocumentsPanel() {
  const { pushToast } = useToast();
  const [shares, setShares] = useState<ShareItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/vault/shares");
      if (res.ok) {
        const d = await res.json();
        setShares(d.shares || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const revoke = async (shareId: string) => {
    const res = await fetch("/api/vault/shares", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shareId }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Share link revoked immediately" });
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Share2 className="h-6 w-6 text-[#2563EB]" />
          Shared Documents &amp; Access Controls
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage active document share links, one-time permissions, and immediate revocations.
        </p>
      </div>

      {loading ? (
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : shares.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-xs text-[var(--text-secondary)]">
          No document shares created or received yet. Share files directly from your Secure Vault.
        </div>
      ) : (
        <div className="space-y-3">
          {shares.map((s) => {
            const expired = new Date(s.expiresAt) <= new Date();
            return (
              <div
                key={s.id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <p className="text-sm font-bold">{s.file.originalName}</p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    Recipient: {s.recipientEmail || "Authenticated Link Holder"} •{" "}
                    {s.permissionType} • Accesses: {s.accessCount}
                    {s.maxAccesses ? ` / ${s.maxAccesses}` : ""} • Expires{" "}
                    {formatDateTime(s.expiresAt)}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">Purpose: {s.purpose}</p>
                </div>
                <div>
                  {s.revokedAt ? (
                    <span className="rounded-full bg-red-50 px-3 py-1 font-semibold text-[#DC2626]">
                      Revoked
                    </span>
                  ) : expired ? (
                    <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600">
                      Expired
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => revoke(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white"
                    >
                      <ShieldOff className="h-3.5 w-3.5" /> Revoke Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
