"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ArrowLeft } from "lucide-react";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";
import { useToast } from "@/components/shared/ToastProvider";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function CompanyRegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [organizationName, setOrganizationName] = useState("");
  const [website, setWebsite] = useState("");
  const [businessDomain, setBusinessDomain] = useState("");
  const [industry, setIndustry] = useState("Technology & SaaS");
  const [companySize, setCompanySize] = useState("51-200");
  const [representativeName, setRepresentativeName] = useState("");
  const [representativeEmail, setRepresentativeEmail] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName,
          website,
          businessDomain,
          industry,
          companySize,
          representativeName,
          representativeEmail,
          registrationNumber,
          password,
          acceptTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Company registration failed.");
      } else {
        pushToast({
          type: "success",
          title: "Organization registered (Pending Admin Verification)",
        });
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
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/"><OfferTrustLogo /></Link>
          <Link href="/login/company" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 shadow-sm space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Company Onboarding</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Organizations start with Pending Verification status until manually reviewed by a Platform Administrator.
            </p>
          </div>

          <Suspense fallback={null}>
            <GoogleSignInButton role="COMPANY_ADMIN" mode="register" />
          </Suspense>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Organization Name</label>
                <input type="text" required value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Business Email Domain</label>
                <input type="text" required value={businessDomain} onChange={(e) => setBusinessDomain(e.target.value)} placeholder="company.in" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Official Website</label>
              <input type="url" required value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://company.in" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Industry</label>
                <input type="text" required value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Company Size</label>
                <select value={companySize} onChange={(e) => setCompanySize(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm">
                  <option>1-50</option>
                  <option>51-200</option>
                  <option>201-1000</option>
                  <option>1000+</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Authorized Representative</label>
                <input type="text" required value={representativeName} onChange={(e) => setRepresentativeName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Representative Email</label>
                <input type="email" required value={representativeEmail} onChange={(e) => setRepresentativeEmail(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">CIN / Registration Number (Optional)</label>
              <input type="text" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Password (min 8 chars)</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>

            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5" />
              <span>I accept the Terms of Use and Privacy Policy.</span>
            </label>

            <button type="submit" disabled={loading} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] dark:bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Organization for Review
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
