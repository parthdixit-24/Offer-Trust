"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft } from "lucide-react";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";
import { useToast } from "@/components/shared/ToastProvider";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

interface RoleLoginFormProps {
  role: "CANDIDATE" | "HR" | "COMPANY_ADMIN" | "PLATFORM_ADMIN";
  title: string;
  subtitle: string;
  registerHref?: string;
  demoEmail?: string;
  demoPassword?: string;
}

export function RoleLoginForm({
  role,
  title,
  subtitle,
  registerHref,
  demoEmail,
  demoPassword,
}: RoleLoginFormProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [requires2FA, setRequires2FA] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDemoMode =
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" &&
    process.env.NODE_ENV !== "production";

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          expectedRole: role,
          ...(requires2FA ? { totpCode } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requires2FA) setRequires2FA(true);
        setError(data.error || "Login failed.");
      } else {
        pushToast({
          type: "success",
          title: "Signed in successfully",
          description: `Welcome back, ${data.user.fullName}`,
        });
        router.push(data.redirectTo);
        router.refresh();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    if (demoEmail) setEmail(demoEmail);
    if (demoPassword) setPassword(demoPassword);
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Return to OfferTrust home">
            <OfferTrustLogo />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 shadow-sm space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          {role !== "PLATFORM_ADMIN" && (
            <Suspense fallback={null}>
              <GoogleSignInButton role={role} mode="login" />
            </Suspense>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={submitLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text-primary)] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {requires2FA && (
              <div>
                <label
                  htmlFor="login-totp"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Authenticator 6-Digit Code
                </label>
                <input
                  id="login-totp"
                  type="text"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {isDemoMode && demoEmail && (
            <div className="rounded-xl border border-dashed border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30 p-3.5 flex items-center justify-between gap-2">
              <div className="text-[11px] text-blue-900 dark:text-blue-200">
                <p className="font-semibold flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Local Demo Account
                </p>
                <p className="font-mono mt-0.5">{demoEmail}</p>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Auto-fill
              </button>
            </div>
          )}

          <div className="border-t border-[var(--border-color)] pt-4 flex flex-col gap-2 text-xs text-[var(--text-secondary)]">
            {registerHref && (
              <p>
                New to OfferTrust?{" "}
                <Link
                  href={registerHref}
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  Create an account
                </Link>
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/login/candidate" className="hover:text-[#2563EB]">Candidate</Link>
              <Link href="/login/hr" className="hover:text-[#2563EB]">HR</Link>
              <Link href="/login/company" className="hover:text-[#2563EB]">Company</Link>
              <Link href="/login/admin" className="hover:text-[#2563EB]">Admin</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
