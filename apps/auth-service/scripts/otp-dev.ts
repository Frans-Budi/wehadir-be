/**
 * DEV-ONLY helper: print the current email-verification OTP for an email.
 */

import "dotenv/config";
import { auth } from "../src/lib/auth";

async function main() {
  const email = process.argv[2];

  if (!email) {
    console.error("Usage: npx tsx scripts/otp-dev.ts <email>");
    process.exit(1);
  }

  const otp = await auth.api.getVerificationOTP({
    query: { email: email.toLowerCase(), type: "email-verification" },
  });

  console.log(otp);
  process.exit(0);
}

main().catch((error) => {
  console.error("[otp-dev] failed:", error);
  process.exit(1);
});
