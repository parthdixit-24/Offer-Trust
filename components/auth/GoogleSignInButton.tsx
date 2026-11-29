"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In is not configured yet in this environment. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see GOOGLE_AUTH_SETUP.md) or sign in with email.",
  admin_google_disabled:
    "Google authentication is disabled for Platform Administrators.",
  admin_registration_disabled:
    "Public administrator registration is disabled.",
  cancelled: "Google Sign-In was cancelled.",
  invalid_state: "Security state validation failed. Please try again.",
  account_exists_link_required:
    "An account with this email already exists. Sign in with your password first, then link Google in your Security Center.",
  verification_failed: "Google identity verification failed. Please try again.",
  email_unverified: "Your Google email address must be verified.",
  account_suspended: "This account is suspended or deactivated.",
};

export function GoogleSignInButton({
  role,
  mode = "login",
}: {
  role: "CANDIDATE" | "HR" | "COMPANY_ADMIN";
  mode?: "login" | "register";
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const oauthError = searchParams.get("oauth_error");
  const [redirecting, setRedirecting] = useState(false);

  const handleGoogle = () => {
    setRedirecting(true);
    router.push(
      `/api/auth/google/start?role=${encodeURIComponent(role)}&mode=${encodeURIComponent(mode)}`
    );
  };

  return (
    <div className="space-y-3">
      {oauthError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{ERROR_MESSAGES[oauthError] || "Google authentication error."}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogle}
        disabled={redirecting}
        className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
      >
        {redirecting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
        )}
        <span>Continue with Google</span>
      </button>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[var(--border-color)]" />
        <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          or continue with email
        </span>
        <div className="flex-grow border-t border-[var(--border-color)]" />
      </div>
    </div>
  );
}
