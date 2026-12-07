import { NextResponse } from "next/server";
import { backfillLogoCutouts } from "@/lib/logo-color";

export const maxDuration = 300;

/** One-off: makes every client's logo background transparent. Protected by CRON_SECRET. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = Number(new URL(req.url).searchParams.get("limit") ?? 100);
  return NextResponse.json(await backfillLogoCutouts(Number.isFinite(limit) ? limit : 100));
}
