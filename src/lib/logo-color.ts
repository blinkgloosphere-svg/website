import "server-only";
import sharp from "sharp";
import { site } from "@/lib/site";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * The colour along the logo's edges as #rrggbb when the edges are one solid
 * colour (a logo on a coloured or black square). "" when the edges are see-through
 * or mixed, e.g. a transparent PNG or a photo, so the page keeps its white box.
 */
export async function logoEdgeColor(input: Buffer | Uint8Array): Promise<string> {
  const { data, info } = await sharp(input, { density: 96 })
    .resize(64, 64, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const px: number[][] = [];
  const at = (x: number, y: number) => {
    const i = (y * w + x) * c;
    px.push([data[i], data[i + 1], data[i + 2], data[i + 3]]);
  };
  for (let x = 0; x < w; x++) {
    at(x, 0);
    at(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    at(0, y);
    at(w - 1, y);
  }
  const opaque = px.filter((p) => p[3] > 230);
  if (opaque.length < px.length * 0.8) return "";
  const median = (k: number) => opaque.map((p) => p[k]).sort((a, b) => a - b)[opaque.length >> 1];
  const m = [median(0), median(1), median(2)];
  const near = opaque.filter((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) < 36).length;
  if (near < opaque.length * 0.85) return "";
  return `#${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Same as logoEdgeColor, for a logo already stored at an address. Never throws. */
export async function logoEdgeColorFromUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url.startsWith("/") ? `${site.url}${url}` : url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) return "";
    return await logoEdgeColor(buf);
  } catch {
    return "";
  }
}

/** Works out the edge colour again when the logo changed. Never fails a save. */
export async function withLogoEdge<T extends { companyLogoUrl?: string | null; logoEdge?: string }>(config: T, previousLogoUrl: string | null): Promise<T> {
  if (!config.companyLogoUrl) return { ...config, logoEdge: "" };
  if (config.companyLogoUrl === previousLogoUrl) return config;
  return { ...config, logoEdge: await logoEdgeColorFromUrl(config.companyLogoUrl) };
}
