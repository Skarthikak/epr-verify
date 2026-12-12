import { existsSync } from "node:fs";
import {
  gstinInputSchema,
  lookupGstinLive,
} from "../src/lib/adapters/gstn/real.ts";

if (!process.env.GSTIN_API_KEY && existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

async function main() {
  const [input] = process.argv.slice(2);
  if (!input) {
    throw new Error(
      "Usage: npx tsx scripts/test-gstn-live.ts <GSTIN>",
    );
  }

  const parsedInput = gstinInputSchema.safeParse(input);
  if (!parsedInput.success) {
    console.log(
      "Input validation: PASS (Zod rejected the GSTIN; no live API request sent)",
    );
    console.log(
      JSON.stringify(
        {
          gstin: input,
          issues: parsedInput.error.issues.map(({ message, path }) => ({
            path,
            message,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }

  const { result, response } = await lookupGstinLive(parsedInput.data);
  console.log("Live GSTIN API response:");
  console.log(JSON.stringify(response, null, 2));
  console.log("Mapped GstnResult:");
  console.log(JSON.stringify(result, null, 2));

  if (!response.data.status || !response.data.legal_name.trim()) {
    throw new Error("Live response is missing status or legal name.");
  }
  console.log("Response validation: PASS (status present; legal name non-empty)");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown failure";
  console.error(`GSTIN live test failed: ${message}`);
  process.exitCode = 1;
});
