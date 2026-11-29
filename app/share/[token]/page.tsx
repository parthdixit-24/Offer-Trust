"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { Lock, ShieldAlert, Download, Loader2 } from "lucide-react";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";

export default function ShareTokenViewerPage() {
  const params = useParams<{ token: string }>();
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const openShare = async (suppliedPw?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/vault/shares/${params.token}`, {
        method: suppliedPw ? "POST" : "GET",
        ...(suppliedPw
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password: suppliedPw }),
            }
          : {}),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        if (d.passwordRequired) {
          setNeedsPassword(true);
        } else {
          setError(d.error || "Unable to access shared document.");
        }
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="mx-auto max-w-md w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 shadow-sm space-y-5 text-center">
        <div className="flex justify-center">
          <OfferTrustLogo />
        </div>
        <h1 className="text-xl font-bold">Secure Shared Document</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Access is logged and protected by expiration, recipient verification, and revocation controls.
        </p>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2 text-left">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {needsPassword ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void openShare(password);
            }}
            className="space-y-3"
          >
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter share password"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Unlock &amp; View Document
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={() => openShare()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Open Shared Document
          </button>
        )}
      </div>
    </div>
  );
}
