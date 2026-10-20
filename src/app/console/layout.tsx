import { context } from "@/lib/context";
import { Shell } from "@/components/shell";
export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const c = await context();
  return (
    <Shell role={c.role} email={c.user.email ?? ""}>
      {children}
    </Shell>
  );
}
