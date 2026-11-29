"use client";

import React, { useEffect, useState } from "react";
import {
  Shield,
  KeyRound,
  Smartphone,
  LogOut,
  Download,
  Unlink,
  Link2,
  CheckCircle2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface SecurityData {
  email: string;
  role: string;
  twoFactorEnabled: boolean;
  currentSessionId: string;
  oauthAccounts: Array<{ id: string; provider: string; email: string; linkedAt: string }>;
  sessions: Array<{
    id: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
  recentEvents: Array<{ id: string; action: string; resourceType: string; createdAt: string }>;
}

export function SecurityCenterPanel() {
  const { pushToast } = useToast();
  const [data, setData] = useState<SecurityData | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [twoFaSetup, setTwoFaSetup] = useState<{
    secret: string;
    qrDataUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");

  const load = async () => {
    const res = await fetch("/api/security");
    if (res.ok) setData(await res.json());
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CHANGE_PASSWORD", currentPassword, newPassword }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Password update failed" });
    } else {
      pushToast({ type: "success", title: "Password updated" });
      setCurrentPassword("");
      setNewPassword("");
      void load();
    }
  };

  const revokeSession = async (sessionId: string) => {
    await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REVOKE_SESSION", sessionId }),
    });
    pushToast({ type: "success", title: "Session revoked" });
    void load();
  };

  const revokeAllOther = async () => {
    await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REVOKE_ALL_SESSIONS" }),
    });
    pushToast({ type: "success", title: "All other sessions signed out" });
    void load();
  };

  const unlinkGoogle = async () => {
    const res = await fetch("/api/auth/google/unlink", { method: "POST" });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Unlink failed" });
    } else {
      pushToast({ type: "success", title: "Google account unlinked" });
      void load();
    }
  };

  const start2FA = async () => {
    const res = await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SETUP_2FA" }),
    });
    if (res.ok) setTwoFaSetup(await res.json());
  };

  const enable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ENABLE_2FA", code: totpCode }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Invalid code" });
    } else {
      pushToast({ type: "success", title: "Two-Factor Authentication enabled" });
      setTwoFaSetup(null);
      setTotpCode("");
      void load();
    }
  };

  const disable2FA = async () => {
    await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DISABLE_2FA" }),
    });
    pushToast({ type: "info", title: "Two-Factor Authentication disabled" });
    void load();
  };

  const exportMyData = async () => {
    const res = await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "EXPORT_DATA" }),
    });
    if (res.ok) {
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "offertrust-data-export.json";
      a.click();
    }
  };

  if (!data) {
    return <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  const googleLinked = data.oauthAccounts.find((a) => a.provider === "google");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-[#2563EB]" />
            Personal Security Center
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage linked identity providers, password, TOTP two-factor authentication, active sessions, and data exports.
          </p>
        </div>
        <button
          type="button"
          onClick={exportMyData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Download className="h-4 w-4" /> Export Account Data (JSON)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Google Account Linking */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#2563EB]" /> Linked Identity Providers
          </h2>
          {googleLinked ? (
            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)] text-xs">
              <div>
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Google Connected
                </p>
                <p className="text-[var(--text-secondary)] mt-0.5">{googleLinked.email}</p>
              </div>
              <button
                type="button"
                onClick={unlinkGoogle}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-[#DC2626]"
              >
                <Unlink className="h-3.5 w-3.5" /> Unlink
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)] text-xs">
              <div>
                <p className="font-semibold">Google Sign-In Not Linked</p>
                <p className="text-[var(--text-secondary)]">Link your Google identity for one-click verified login.</p>
              </div>
              <a
                href={`/api/auth/google/start?role=${data.role}&mode=link`}
                className="rounded-lg bg-[#2563EB] px-3 py-1.5 font-semibold text-white"
              >
                Link Google
              </a>
            </div>
          )}
        </div>

        {/* Two-Factor Authentication */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#0D9488]" /> Two-Factor Authentication (TOTP)
          </h2>
          {data.twoFactorEnabled ? (
            <div className="flex items-center justify-between rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 border border-emerald-200 dark:border-emerald-900 text-xs">
              <span className="font-bold text-[#16A34A]">2FA is Active on Your Account</span>
              <button type="button" onClick={disable2FA} className="rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white">
                Disable 2FA
              </button>
            </div>
          ) : twoFaSetup ? (
            <form onSubmit={enable2FA} className="space-y-3 text-xs">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={twoFaSetup.qrDataUrl} alt="2FA QR Code" className="h-28 w-28 rounded-lg border" />
                <div className="space-y-1">
                  <p className="font-semibold">Scan with Google Authenticator / Authy</p>
                  <p className="font-mono text-[11px] break-all">Secret: {twoFaSetup.secret}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Recovery codes: {twoFaSetup.recoveryCodes.join(", ")}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <input type="text" required value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="Enter 6-digit code" className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 flex-1" />
                <button type="submit" className="rounded-xl bg-[#0D9488] px-4 py-2 font-semibold text-white">Verify &amp; Enable</button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)] text-xs">
              <span>Add an extra authenticator-app verification step.</span>
              <button type="button" onClick={start2FA} className="rounded-lg bg-[#0D9488] px-3 py-1.5 font-semibold text-white">
                Setup 2FA
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Change Password */}
      <form onSubmit={changePassword} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#2563EB]" /> Change Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input type="password" required placeholder="Current Password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="password" required minLength={8} placeholder="New Password (min 8 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <button type="submit" className="rounded-xl bg-[#0F172A] dark:bg-[#2563EB] px-4 py-2 font-semibold text-white">Update Password</button>
        </div>
      </form>

      {/* Active Sessions */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Active Sessions ({data.sessions.length})</h2>
          <button type="button" onClick={revokeAllOther} className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline">
            <LogOut className="h-3.5 w-3.5" /> Sign out all other sessions
          </button>
        </div>
        <div className="space-y-2.5 text-xs">
          {data.sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-page)] p-3.5 border border-[var(--border-color)]">
              <div>
                <p className="font-semibold">
                  {s.id === data.currentSessionId ? "Current Session" : "Active Session"} • IP: {s.ipAddress || "Unknown"}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate max-w-md">
                  {s.userAgent || "Unknown device"} • Created {formatDateTime(s.createdAt)}
                </p>
              </div>
              {s.id !== data.currentSessionId && (
                <button type="button" onClick={() => revokeSession(s.id)} className="rounded-lg border border-red-200 px-3 py-1 font-semibold text-[#DC2626]">
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
