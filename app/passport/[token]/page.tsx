import React from "react";
import { prisma } from "@/lib/db";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Award, ShieldCheck, Lock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PublicCareerPassportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const passport = await prisma.careerPassport.findUnique({
    where: { shareToken: token },
    include: { user: { select: { email: true } } },
  });

  const isUnavailable =
    !passport ||
    !passport.isPublic ||
    Boolean(passport.revokedAt) ||
    Boolean(passport.expiresAt && passport.expiresAt <= new Date());

  let offers: Array<{
    offerRef: string;
    claimedCompanyName: string;
    status: string;
    versions: Array<{ jobTitle: string }>;
  }> = [];

  if (passport && !isUnavailable && passport.showVerifiedOffers) {
    await prisma.careerPassport.update({
      where: { id: passport.id },
      data: { viewCount: { increment: 1 } },
    });
    offers = await prisma.offer.findMany({
      where: {
        OR: [
          { candidateId: passport.userId },
          { candidateEmail: passport.user.email },
        ],
        status: { in: ["ISSUED", "ACCEPTED"] },
      },
      select: {
        offerRef: true,
        claimedCompanyName: true,
        status: true,
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: { jobTitle: true },
        },
      },
    });
  }

  const skills: string[] = passport
    ? JSON.parse(passport.skillsJson || "[]")
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-2xl px-4">
          {isUnavailable ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center">
              <Lock className="h-8 w-8 text-[var(--text-secondary)] mx-auto mb-2" />
              <h1 className="text-lg font-bold">Career Passport Unavailable</h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                This passport is private, expired, or has been revoked by its owner.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 shadow-sm space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-color)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center">
                    <Award className="h-6 w-6 text-[#2563EB]" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold">{passport.displayName}</h1>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {passport.headline} (Self-Reported Profile)
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  OfferTrust Passport
                </span>
              </div>

              {skills.length > 0 && (
                <div>
                  <h2 className="text-xs font-bold uppercase text-[var(--text-secondary)] mb-2">
                    Skills (Self-Reported)
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {skills.map((s) => (
                      <span key={s} className="rounded-lg bg-[var(--bg-page)] border border-[var(--border-color)] px-2.5 py-1 text-xs">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {passport.showVerifiedOffers && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase text-[#16A34A] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> Independently Verified Offer Credentials
                  </h2>
                  {offers.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No verified offers attached.</p>
                  ) : (
                    offers.map((o) => (
                      <div key={o.offerRef} className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-3.5 border border-[var(--border-color)] text-xs">
                        <div>
                          <p className="font-bold">{o.claimedCompanyName}</p>
                          <p className="text-[var(--text-secondary)]">{o.versions[0]?.jobTitle} • {o.offerRef}</p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="rounded-xl bg-slate-100 p-3.5 text-xs text-[#0F172A] flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#2563EB] shrink-0" />
                <span>Salary, email, phone number, and private documents are excluded from public Career Passports.</span>
              </div>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
