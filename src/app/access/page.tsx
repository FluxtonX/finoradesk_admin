import { signOut } from "@/lib/actions";
export default async function Access({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  return (
    <main id="main" className="auth-wrap">
      <section className="panel">
        <p className="eyebrow">RESTRICTED ACCESS</p>
        <h1>
          {reason === "setup"
            ? "Administration setup is needed."
            : reason === "verify"
              ? "Verify your account email."
              : "A platform role is required."}
        </h1>
        <p>
          {reason === "setup"
            ? "Apply the reviewed administration migration before using this app. See admin/README.md."
            : reason === "verify"
              ? "Complete your account email verification, then sign in again."
              : "Ask a super admin to assign your existing verified account a staff role. Business owner permissions do not grant platform access."}
        </p>
        <form action={signOut}>
          <button className="button">Return to sign in</button>
        </form>
      </section>
    </main>
  );
}
