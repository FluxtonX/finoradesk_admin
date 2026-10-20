import { identity } from "@/lib/context";
import { Security } from "@/components/auth";
import { signOut } from "@/lib/actions";
export default async function SecurityPage() {
  await identity();
  return (
    <main id="main" className="auth-wrap">
      <section className="panel auth-panel">
        <Security />
        <form action={signOut}>
          <button className="text-link">Sign out</button>
        </form>
      </section>
    </main>
  );
}
