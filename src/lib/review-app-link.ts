import "server-only";
import { writeReviewUri } from "@/lib/places";

/** The Google place ID inside a classic review link (…/writereview?placeid=…). */
export const placeIdFrom = (link: string) => link.match(/[?&]placeid=([^&#]+)/i)?.[1] ?? null;

/**
 * Adds Google's "write a review" link (opens the Maps app on phones) when the
 * review link names a place and the app link is missing. Never fails a save.
 */
export async function withReviewAppLink<T extends { reviewLink?: string; reviewAppLink?: string }>(config: T): Promise<T> {
  if (config.reviewAppLink) return config;
  const placeId = placeIdFrom(config.reviewLink ?? "");
  if (!placeId) return config;
  const uri = await writeReviewUri(decodeURIComponent(placeId)).catch(() => null);
  return uri ? { ...config, reviewAppLink: uri } : config;
}

/** Fills the app link for every business that has a place ID but no app link yet. */
export async function backfillReviewAppLinks(limit = 100) {
  const { getRepo } = await import("@/lib/data");
  const repo = await getRepo();
  const todo = (await repo.listBusinesses()).filter((b) => !b.config.reviewAppLink && placeIdFrom(b.config.reviewLink)).slice(0, limit);
  let filled = 0;
  const failed: string[] = [];
  for (const b of todo) {
    const config = await withReviewAppLink(b.config);
    if (config.reviewAppLink) {
      await repo.updateBusiness(b.id, { config });
      filled++;
    } else failed.push(b.name);
  }
  return { checked: todo.length, filled, failed };
}
