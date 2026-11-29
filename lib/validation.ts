import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  expectedRole: z
    .enum(["CANDIDATE", "HR", "COMPANY_ADMIN", "PLATFORM_ADMIN"])
    .optional(),
});

export const candidateRegisterSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
  phone: z.string().max(20).optional(),
  professionalStatus: z.string().max(80).optional(),
  acceptTerms: z.literal(true, {
    message: "You must accept the terms and privacy policy.",
  }),
});

export const hrRegisterSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  companyName: z.string().min(2).max(160),
  designation: z.string().min(2).max(100),
  invitationToken: z.string().optional(),
  password: z.string().min(8).max(128),
  acceptTerms: z.literal(true),
});

export const companyRegisterSchema = z.object({
  organizationName: z.string().min(2).max(160),
  website: z.string().url("Please enter a valid website URL (including https://)."),
  businessDomain: z.string().min(3).max(120),
  industry: z.string().min(2).max(80),
  companySize: z.string().min(1).max(40),
  representativeName: z.string().min(2).max(120),
  representativeEmail: z.string().email(),
  registrationNumber: z.string().max(80).optional(),
  supportingNote: z.string().max(1000).optional(),
  password: z.string().min(8).max(128),
  acceptTerms: z.literal(true),
});

export const createOfferSchema = z.object({
  candidateName: z.string().min(2).max(120),
  candidateEmail: z.string().email(),
  jobTitle: z.string().min(2).max(120),
  department: z.string().max(80).optional(),
  employmentType: z.string().default("Full-Time"),
  workLocation: z.string().min(2).max(120),
  issueDate: z.string(),
  joiningDate: z.string().optional(),
  acceptanceDeadline: z.string().optional(),
  reportingManager: z.string().max(120).optional(),
  currency: z.string().default("INR"),
  annualFixed: z.coerce.number().int().min(0),
  annualVariable: z.coerce.number().int().min(0).default(0),
  joiningBonus: z.coerce.number().int().min(0).default(0),
  retentionBonus: z.coerce.number().int().min(0).default(0),
  employerContributions: z.coerce.number().int().min(0).default(0),
  esopDetails: z.string().max(300).optional(),
  esopValue: z.coerce.number().int().min(0).default(0),
  otherBenefits: z.string().max(500).optional(),
  action: z.enum(["DRAFT", "ISSUE"]).default("ISSUE"),
});

export const consentRequestSchema = z.object({
  candidateEmail: z.string().email(),
  purpose: z.string().min(5).max(500),
  requestedFields: z
    .array(
      z.enum([
        "annualCtc",
        "fixedSalary",
        "variableCompensation",
        "joiningBonus",
        "currency",
        "verificationStatus",
      ])
    )
    .min(1),
  requestedDuration: z.enum(["ONE_TIME", "24_HOURS", "7_DAYS", "30_DAYS"]),
});

export const fraudReportSchema = z.object({
  title: z.string().min(5).max(160),
  category: z.enum([
    "FAKE_OFFER_LETTER",
    "ALTERED_COMPENSATION",
    "COMPANY_IMPERSONATION",
    "UNAUTHORIZED_RECRUITER",
    "RECRUITMENT_PAYMENT_SCAM",
    "CONFLICTING_OFFER_RECORDS",
    "FORGED_SIGNATURES",
    "MISUSE_OF_INFORMATION",
    "OTHER_SUSPICIOUS_ACTIVITY",
  ]),
  description: z.string().min(15).max(3000),
  offerId: z.string().optional(),
  suspectedOrgName: z.string().max(160).optional(),
  suspectedRecruiter: z.string().max(160).optional(),
  suspectedDomain: z.string().max(160).optional(),
  incidentDate: z.string().optional(),
});
