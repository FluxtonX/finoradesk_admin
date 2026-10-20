// Run explicitly after migration 018. This script is never imported by Next.js.
import { createClient } from "@supabase/supabase-js";
try {
  process.loadEnvFile(".env.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const email = process.argv[2];
if (
  !email ||
  !process.env.NEXT_PUBLIC_SUPABASE_URL ||
  !process.env.SUPABASE_SERVICE_ROLE_KEY
) {
  console.error(
    "Usage: npm run setup:super-admin -- verified-account@example.com. Set server-only SUPABASE_SERVICE_ROLE_KEY in ignored configuration for this command.",
  );
  process.exit(1);
}
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const { error } = await db.rpc("admin_bootstrap", { account_email: email });
if (error) {
  console.error(
    error.code === "P0001"
      ? error.message
      : "Bootstrap failed. Check migration 018 and the service credential. No credentials printed.",
  );
  process.exitCode = 1;
} else
  console.log(
    "Initial super admin provisioned. Sign in and complete authenticator setup.",
  );
