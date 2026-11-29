import React from "react";
import Link from "next/link";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { prisma } from "@/lib/db";
import { verifyCanonicalSignature } from "@/lib/crypto";
import { formatDate } from "@/lib/utils";
import { ShieldCheck, ShieldAlert, ArrowLeft, Lock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PublicVerifyTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const decoded = decodeURIComponent(token).trim();

  const offer = await prisma.offer.findFirst({
    where: {
      OR: [{ publicToken: decoded }, { offerRef: decoded.toUpperCase() }],
    },
    include: {
      organization: {
        select: { name: true, primaryDomain: true, verificationStatus: true },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
      digitalSignatures: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
    },
  });

  const latestVersion = offer?.versions[0];
  const latestSig = offer?.digitalSignatures[0];
  const signatureValid =
    latestSig && latestVersion?.canonicalPayloadJson
      ? verifyCanonicalSignature(
          latestVersion.canonicalPayloadJson,
          latestSig.signature,
          latestSig.publicKeyPem
        )
      : false;

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Verification Search
          </Link>

          {!offer ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-900 dark:bg-amber-950/30">
              <ShieldAlert className="h-10 w-10 text-[#F59E0B] mx-auto mb-3" />
              <h1 className="text-xl font-bold text-[var(--text-primary)]">
                No Matching OfferTrust Record
              </h1>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                The token or reference <span className="font-mono font-semibold">{decoded}</span> was not found. Note that an unregistered offer is not automatically fraudulent.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-color)] pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center">
                    <ShieldCheck className="h-7 w-7 text-[#2563EB]" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-[var(--text-primary)]">
                      Offer Verification Passport
                    </h1>
                    <p className="text-xs text-[var(--text-secondary)] font-mono">
                      {offer.offerRef} • Version {offer.currentVersion}
                    </p>
                  </div>
                </div>
                <StatusBadge status={offer.status} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)]">
                  <p className="text-xs text-[var(--text-secondary)]">Issuing Organization</p>
                  <p className="font-bold text-[var(--text-primary)] mt-0.5">
                    {offer.organization?.name ?? offer.claimedCompanyName}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Domain: {offer.organization?.primaryDomain ?? "Unregistered"}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)]">
                  <p className="text-xs text-[var(--text-secondary)]">Role & Issue Date</p>
                  <p className="font-bold text-[var(--text-primary)] mt-0.5">
                    {latestVersion?.jobTitle ?? "—"}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Issued: {formatDate(latestVersion?.issueDate)}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)]">
                  <p className="text-xs text-[var(--text-secondary)]">Cryptographic Manifest</p>
                  <p
                    className={`font-bold mt-0.5 ${
                      signatureValid
                        ? "text-[#1D4ED8] dark:text-blue-400"
                        : "text-[#DC2626] dark:text-red-400"
                    }`}
                  >
                    {signatureValid ? "Ed25519 Signature Valid" : "Signature Unverified"}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono">
                    Key ID: {latestSig?.keyId ?? "None"}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)]">
                  <p className="text-xs text-[var(--text-secondary)]">Issuer Verification</p>
                  <div className="mt-1">
                    <StatusBadge
                      status={offer.organization?.verificationStatus ?? "UNREGISTERED"}
                    />
                  </div>
                </div>
              </div>

              {offer.status === "REVOKED" && offer.revocationReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <strong>Revocation Reason:</strong> {offer.revocationReason}
                </div>
              )}

              <div className="flex items-center gap-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-4 text-xs text-[#0F172A] dark:text-slate-200">
                <Lock className="h-4 w-4 shrink-0 text-[#2563EB]" />
                <span>
                  Privacy Protection Active: Candidate identity, email, phone number, and compensation values are never disclosed in public QR verification results.
                </span>
              </div>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
