"use client";

import React, { useEffect, useState } from "react";
import { Award, QrCode, RefreshCw, Eye, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface PassportData {
  id: string;
  displayName: string;
  headline: string | null;
  skillsJson: string;
  showVerifiedOffers: boolean;
  showCertifications: boolean;
  isPublic: boolean;
  viewCount: number;
}

interface VerifiedOffer {
  offerRef: string;
  claimedCompanyName: string;
  status: string;
  versions: Array<{ jobTitle: string; issueDate: string }>;
}

export default function CandidatePassportPage() {
  const { pushToast } = useToast();
  const [passport, setPassport] = useState<PassportData | null>(null);
  const [offers, setOffers] = useState<VerifiedOffer[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [headline, setHeadline] = useState("");
  const [skillsText, setSkillsText] = useState("");

  const load = async () => {
    const res = await fetch("/api/passport");
    if (res.ok) {
      const d = await res.json();
      setPassport(d.passport);
      setOffers(d.verifiedOffers || []);
      setShareUrl(d.shareUrl);
      setQrDataUrl(d.qrDataUrl);
      setDisplayName(d.passport.displayName || "");
      setHeadline(d.passport.headline || "");
      setSkillsText((JSON.parse(d.passport.skillsJson || "[]") as string[]).join(", "));
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const updatePassport = async (patch: Record<string, unknown>) => {
    const res = await fetch("/api/passport", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Career Passport updated" });
      void load();
    }
  };

  if (!passport) {
    return <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="h-6 w-6 text-[#2563EB]" />
            Digital Career Passport
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Share verified offer credentials and self-reported skills without exposing salary, phone number, or private documents.
          </p>
        </div>
        <button
          type="button"
          onClick={() => updatePassport({ isPublic: !passport.isPublic })}
          className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
            passport.isPublic ? "bg-[#16A34A]" : "bg-[#0F172A] dark:bg-[#2563EB]"
          }`}
        >
          {passport.isPublic ? "Public Sharing: ON (Click to Disable)" : "Enable Public Passport Link"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold">Profile &amp; Privacy Controls</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Display Name (Self-Reported)</label>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Headline (Self-Reported)</label>
              <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-semibold mb-1">Skills (Comma-separated, Self-Reported)</label>
            <input type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          </div>

          <div className="flex flex-wrap gap-4 text-xs pt-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={passport.showVerifiedOffers}
                onChange={(e) => updatePassport({ showVerifiedOffers: e.target.checked })}
              />
              <span>Show Independently Verified Offer Credentials</span>
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() =>
                updatePassport({
                  displayName,
                  headline,
                  skills: skillsText
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Passport Details
            </button>
            <button
              type="button"
              onClick={() => updatePassport({ action: "REVOKE_LINK" })}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-[#DC2626]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Revoke &amp; Rotate Link
            </button>
          </div>

          <div className="border-t border-[var(--border-color)] pt-4 space-y-2">
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" /> Independently Verified Credentials ({offers.length})
            </h3>
            {offers.map((o) => (
              <div key={o.offerRef} className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-3 text-xs border border-[var(--border-color)]">
                <span>
                  <strong>{o.claimedCompanyName}</strong> — {o.versions[0]?.jobTitle} ({o.offerRef})
                </span>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        </div>

        {/* QR & Share Card */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4 text-center">
          <h2 className="text-sm font-bold flex items-center justify-center gap-2">
            <QrCode className="h-4 w-4 text-[#2563EB]" /> Shareable Passport QR
          </h2>
          {qrDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="Career Passport QR" className="mx-auto h-40 w-40 rounded-xl border p-2 bg-white" />
          )}
          <p className="text-[11px] text-[var(--text-secondary)]">
            Views: <strong>{passport.viewCount}</strong> • Salary &amp; contact info are never included.
          </p>
          {shareUrl && (
            <div className="space-y-2">
              <code className="block break-all rounded-lg bg-[var(--bg-page)] p-2 text-[10px] font-mono">
                {shareUrl}
              </code>
              {passport.isPublic && (
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview Public Passport
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
