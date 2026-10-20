import { Login } from "@/components/auth";
import { Notice } from "@/components/ui";
import { configured } from "@/lib/supabase";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const p = await searchParams;
  return (
    <main id="main" className="auth-wrap">
      <div className="auth-intro">
        <span className="eyebrow">FINOREDESK · PLATFORM ADMIN</span>
        <h1>
          A clear view.
          <br />A steady hand.
        </h1>
        <p>
          One place to support your businesses and keep the platform moving.
        </p>
        <div className="auth-note">
          Restricted staff access · Authenticator required
        </div>
      </div>
      <section className="panel auth-panel">
        <h2>Welcome back.</h2>
        <p className="muted">Sign in with your assigned platform account.</p>
        {p.error && (
          <Notice error>
            This link has expired or could not be verified. Request a new
            recovery email.
          </Notice>
        )}
        {configured() ? (
          <Login />
        ) : (
          <Notice>
            Set up admin/.env.local using .env.example to connect hosted
            Supabase.
          </Notice>
        )}
      </section>
    </main>
  );
}
