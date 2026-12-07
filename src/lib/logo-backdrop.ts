import type { BusinessConfig } from "@/lib/types";

/**
 * The colour of the box behind the logo on the review page, or null for no box.
 * "Match logo" (the default) uses the logo's own edge colour, so a logo on a black
 * square sits on black instead of showing a white border; otherwise white.
 */
export function logoBackdrop(c: Pick<BusinessConfig, "logoBackground" | "logoEdge">): string | null {
  if (c.logoBackground === "none") return null;
  return c.logoBackground || c.logoEdge || "#ffffff";
}
