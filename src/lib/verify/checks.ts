export const VERIFICATION_CHECKS = [
  "certificate_registry",
  "pwp_registration",
  "spcb_consent",
  "gstin_status",
  "annual_capacity",
  "duplicate_certificate",
] as const;

export type VerificationCheck = (typeof VERIFICATION_CHECKS)[number];
