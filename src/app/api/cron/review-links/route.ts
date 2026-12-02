import { NextResponse } from "next/server";
import { backfillReviewAppLinks } from "@/lib/review-app-link";

/** Fills Google's "write a review" app links for businesses missing one. Needs `Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await backfillReviewAppLinks());
}
