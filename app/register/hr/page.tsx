"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ArrowLeft } from "lucide-react";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";
import { useToast } from "@/components/shared/ToastProvider";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function HrRegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [designation, setDesignation] = useState("");
  const [invitationToken, setInvitationToken] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register/hr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          companyName,
          designation,
          invitationToken: invitationToken || undefined,
          password,
          acceptTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
      } else {
        pushToast({ type: "success", title: "HR account created" });
        router.push(data.redirectTo);
      }
    } catch {
      setError("Network error during registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/"><OfferTrustLogo /></Link>
          <Link href="/login/hr" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 shadow-sm space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">HR Professional Registration</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              HR accounts remain restricted until organization membership is approved or a valid invitation token is provided.
            </p>
          </div>

          <Suspense fallback={null}>
            <GoogleSignInButton role="HR" mode="register" />
          </Suspense>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Professional Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Company Name</label>
              <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation</label>
              <input type="text" required value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Talent Acquisition Lead" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Invitation Token (Optional)</label>
              <input type="text" value={invitationToken} onChange={(e) => setInvitationToken(e.target.value)} placeholder="Single-use org invite token" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password (min 8 chars)</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-sm" />
            </div>
            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5" />
              <span>I accept the Terms of Use and Privacy Policy.</span>
            </label>
            <button type="submit" disabled={loading} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Register HR Account
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
