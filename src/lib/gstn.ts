import { lookupGstinLive } from "@/lib/adapters/gstn/real";
import { GstnVerificationError } from "@/lib/gstn-errors";
export { GstnVerificationError } from "@/lib/gstn-errors";

export interface GstnResult {
  status: string;
  name?: string;
}

export async function verifyGstin(
  gstin: string,
): Promise<GstnResult> {
  if (process.env.DATA_MODE?.includes("gstn_live")) {
    return (await lookupGstinLive(gstin)).result;
  }

  if (!process.env.GSP_API_KEY || !process.env.GSP_BASE_URL) {
    throw new GstnVerificationError(
      "GSTIN GSP credentials are not configured.",
      "configuration",
    );
  }

  throw new GstnVerificationError(
    "The configured GSTIN GSP adapter is not implemented.",
    "configuration",
  );
}
