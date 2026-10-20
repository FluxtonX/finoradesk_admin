import { identity } from "@/lib/context";
import { Password } from "@/components/auth";
export default async function PasswordPage() {
  await identity();
  return (
    <main id="main" className="auth-wrap">
      <section className="panel auth-panel">
        <h1>Update your password.</h1>
        <p className="muted">MFA verification is required before saving.</p>
        <Password />
      </section>
    </main>
  );
}
