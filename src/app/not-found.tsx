import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="auth-wrap">
      <div className="panel">
        <h1>Page unavailable.</h1>
        <Link className="button" href="/console">
          Back to administration
        </Link>
      </div>
    </main>
  );
}
