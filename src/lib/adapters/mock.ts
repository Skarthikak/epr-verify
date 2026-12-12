import { DEMO_RECORDS, type DemoCertRecord } from "@/lib/demo-samples";

export function findMockCertificate(certId: string): DemoCertRecord | null {
  return DEMO_RECORDS[certId.toUpperCase()] ?? null;
}
