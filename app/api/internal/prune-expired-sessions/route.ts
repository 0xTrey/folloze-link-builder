import { NextResponse } from "next/server";
import { purgeExpiredSessions } from "@/lib/db";

const noStore = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Cleanup unavailable" }, { status: 503, headers: noStore });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  }

  try {
    const deleted = await purgeExpiredSessions();
    return NextResponse.json({ deleted }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Cleanup failed" }, { status: 503, headers: noStore });
  }
}
