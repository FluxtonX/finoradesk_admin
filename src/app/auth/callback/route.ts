import { NextRequest, NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let destination = "/login?error=recovery";
  if (code) {
    const db = await serverClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      destination =
        request.nextUrl.searchParams.get("next") === "/password"
          ? "/password"
          : "/console";
  }
  return new NextResponse(null, {
    status: 307,
    headers: { Location: destination, "Cache-Control": "no-store" },
  });
}
