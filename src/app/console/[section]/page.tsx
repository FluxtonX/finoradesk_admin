import { notFound } from "next/navigation";
import { RecordList, type Params } from "@/components/record-list";
export default async function Section({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Params>;
}) {
  const { section } = await params;
  if (
    ![
      "businesses",
      "users",
      "support",
      "subscriptions",
      "legacy_subscriptions",
      "deliveries",
      "privacy",
      "staff",
      "audit",
    ].includes(section)
  )
    notFound();
  return <RecordList section={section} params={await searchParams} />;
}
