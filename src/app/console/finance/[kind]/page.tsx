import { notFound } from "next/navigation";
import { RecordList, type Params } from "@/components/record-list";
export default async function Finance({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Params>;
}) {
  const { kind } = await params;
  if (!["invoices", "expenses", "payments", "contacts"].includes(kind))
    notFound();
  return <RecordList section={kind} params={await searchParams} />;
}
