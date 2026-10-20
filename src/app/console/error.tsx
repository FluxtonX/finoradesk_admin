"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="panel">
      <h1>Records could not be loaded.</h1>
      <p>
        Check the connection and administration database setup, then retry.
        Reload the current record before repeating an administrative action.
      </p>
      <button className="button" onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
