import { prisma } from "@/lib/db";
import { extractDomainFromEmail } from "@/lib/utils";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
]);

const PAYMENT_PHRASES = [
  "security deposit",
  "registration fee",
  "training fee",
  "laptop deposit",
  "pay via upi",
  "refundable fee",
  "processing fee",
];

const URGENCY_PHRASES = [
  "pay within 2 hours",
  "offer will expire immediately",
  "urgent payment required",
  "send money today",
];

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

export interface ScamScanInput {
  recruiterEmail?: string;
  claimedOrg?: string;
  claimedWebsite?: string;
  messageText?: string;
}

export async function runRecruitmentScamScan(input: ScamScanInput) {
  const indicators: Array<{
    code: string;
    severity: "INFO" | "MODERATE" | "HIGH";
    message: string;
  }> = [];

  const emailDomain = input.recruiterEmail
    ? extractDomainFromEmail(input.recruiterEmail)
    : null;
  const msg = (input.messageText || "").toLowerCase();

  // 1. Check Trust Registry for confirmed scam identifiers
  const searchTerms = [emailDomain, input.claimedOrg, input.claimedWebsite].filter(
    Boolean
  ) as string[];
  if (searchTerms.length > 0) {
    const regMatches = await prisma.registryEntry.findMany({
      where: {
        isPublic: true,
        OR: searchTerms.map((term) => ({
          identifierValue: { contains: term },
        })),
      },
      take: 3,
    });
    for (const m of regMatches) {
      indicators.push({
        code: "REGISTRY_MATCH",
        severity: "HIGH",
        message: `Matches confirmed Trust Registry entry ${m.entryCode} (${m.identifierValue}): ${m.scamType}.`,
      });
    }
  }

  // 2. Check verified organization domains & lookalikes
  const verifiedOrgs = await prisma.organization.findMany({
    where: { verificationStatus: "VERIFIED" },
    include: { domains: true },
  });

  if (emailDomain) {
    if (FREE_EMAIL_PROVIDERS.has(emailDomain)) {
      indicators.push({
        code: "FREE_EMAIL_PROVIDER",
        severity: "MODERATE",
        message: `Recruiter is using a free webmail provider (@${emailDomain}). Free email alone does not prove fraud, but you should verify via the company's official domain.`,
      });
    } else {
      const exactOrg = verifiedOrgs.find(
        (o) =>
          o.primaryDomain.toLowerCase() === emailDomain ||
          o.domains.some((d) => d.domain.toLowerCase() === emailDomain)
      );
      if (exactOrg) {
        indicators.push({
          code: "VERIFIED_DOMAIN_MATCH",
          severity: "INFO",
          message: `Email domain @${emailDomain} matches verified organization ${exactOrg.name}.`,
        });
      } else {
        // Check lookalike similarity against verified domains
        const lookalike = verifiedOrgs.find(
          (o) => levenshtein(emailDomain, o.primaryDomain.toLowerCase()) <= 3
        );
        if (lookalike) {
          indicators.push({
            code: "LOOKALIKE_DOMAIN",
            severity: "HIGH",
            message: `Domain @${emailDomain} closely resembles verified domain @${lookalike.primaryDomain} (${lookalike.name}). Possible impersonation.`,
          });
        } else {
          indicators.push({
            code: "UNREGISTERED_DOMAIN",
            severity: "INFO",
            message: `Domain @${emailDomain} is not registered on OfferTrust. Unregistered status alone does not mean a scam.`,
          });
        }
      }
    }
  }

  // 3. Payment & urgency checks
  const foundPayment = PAYMENT_PHRASES.find((p) => msg.includes(p));
  if (foundPayment) {
    indicators.push({
      code: "PAYMENT_REQUEST",
      severity: "HIGH",
      message: `Message contains payment request phrase ("${foundPayment}"). Legitimate employers do not charge onboarding deposits.`,
    });
  }

  const foundUrgency = URGENCY_PHRASES.find((p) => msg.includes(p));
  if (foundUrgency) {
    indicators.push({
      code: "URGENCY_PRESSURE",
      severity: "MODERATE",
      message: `Message uses high-pressure urgency phrasing ("${foundUrgency}").`,
    });
  }

  if (/https?:\/\/(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy)\/\S+/i.test(msg)) {
    indicators.push({
      code: "SHORTENED_URL",
      severity: "MODERATE",
      message: "Message contains a shortened URL hiding the destination domain.",
    });
  }

  const hasHigh = indicators.some((i) => i.severity === "HIGH");
  const hasMod = indicators.some((i) => i.severity === "MODERATE");
  const riskLevel = hasHigh ? "HIGH" : hasMod ? "MODERATE" : "LOW";

  return {
    riskLevel,
    indicators,
    disclaimer:
      "These are deterministic risk indicators, not legal proof of fraud. Verify directly through the employer's official careers page.",
  };
}
