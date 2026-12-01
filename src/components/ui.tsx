import Link from "next/link";
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <p className="eyebrow">FINOREDESK ADMINISTRATION</p>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </div>
      {children}
    </header>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? "error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
export function Badge({ value }: { value: unknown }) {
  const text = String(value ?? "unknown");
  return (
    <span
      className={`badge ${["active", "verified", "delivered", "fulfilled", "paid"].includes(text) ? "positive" : ["failed", "suspended", "bounced", "complained", "revoked"].includes(text) ? "negative" : ""}`}
    >
      <i />
      {text.replaceAll("_", " ")}
    </span>
  );
}
export function date(value: unknown) {
  if (!value) return "—";
  const d = new Date(String(value));
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-AU", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
}
export function money(value: unknown) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(Number(value ?? 0) / 100);
}
export function Pagination({
  page,
  total,
  more = false,
  size,
  base,
  params,
}: {
  page: number;
  total: number;
  // The server stops counting at 10,000 matches; narrow the search to see the rest.
  more?: boolean;
  size: number;
  base: string;
  params: Record<string, string | undefined>;
}) {
  const url = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(params))
      if (v && k !== "page") p.set(k, v);
    p.set("page", String(n));
    return `${base}?${p}`;
  };
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        {total
          ? `${(page - 1) * size + 1}–${Math.min(page * size, total)} of ${total.toLocaleString("en-AU")}${more ? "+" : ""}`
          : "0 records"}
      </span>
      <div>
        {page > 1 ? (
          <Link className="button secondary" href={url(page - 1)}>
            Previous
          </Link>
        ) : (
          <span className="button disabled">Previous</span>
        )}
        <span>Page {page}</span>
        {page * size < total ? (
          <Link className="button secondary" href={url(page + 1)}>
            Next
          </Link>
        ) : (
          <span className="button disabled">Next</span>
        )}
      </div>
    </nav>
  );
}
