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

const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Makes a logo's solid background transparent, so it sits on any box colour
 * without a visible square. Only the background touching the edges is removed
 * (the inside of an "A" or "O" stays). Returns null when the logo has no solid
 * background, or when removing it would leave almost nothing.
 */
export async function cutOutBackground(input: Buffer | Uint8Array): Promise<{ png: Buffer; edge: string } | null> {
  const edge = await logoEdgeColor(input);
  if (!edge) return null;
  const bg = hexRgb(edge);
  const { data, info } = await sharp(input, { density: 150 })
    .rotate()
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const HARD = 30; // this close to the background colour counts as background (allows for JPEG noise)
  const SOFT = 110; // up to this far, a pixel next to the background is a soft, partly see-through edge
  const dist = (p: number) => Math.hypot(data[p * 4] - bg[0], data[p * 4 + 1] - bg[1], data[p * 4 + 2] - bg[2]);
  const removed = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const visit = (p: number) => {
    if (removed[p] || dist(p) >= HARD) return;
    removed[p] = 1;
    queue[tail++] = p;
  };
  // The outermost 2 pixels are always background: many files have a faint line there.
  const force = (p: number) => {
    if (removed[p]) return;
    removed[p] = 1;
    queue[tail++] = p;
  };
  for (let r = 0; r < 2; r++) {
    for (let x = 0; x < w; x++) {
      force(r * w + x);
      force((h - 1 - r) * w + x);
    }
    for (let y = 0; y < h; y++) {
      force(y * w + r);
      force(y * w + w - 1 - r);
    }
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < w * (h - 1)) visit(p + w);
  }
  if (tail < w * h * 0.02 || tail > w * h * 0.97) return null;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (removed[p]) {
      data[i + 3] = 0;
      continue;
    }
    const x = p % w;
    const touches = (x > 0 && removed[p - 1]) || (x < w - 1 && removed[p + 1]) || (p >= w && removed[p - w]) || (p < w * (h - 1) && removed[p + w]);
    if (!touches) continue;
    const a = Math.min(1, (dist(p) - HARD) / (SOFT - HARD));
    if (a >= 1) continue;
    const alpha = Math.max(0.05, a);
    for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, Math.round(bg[k] + (data[i + k] - bg[k]) / alpha)));
    data[i + 3] = Math.round(data[i + 3] * alpha);
  }
  const png = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 0 }).png({ compressionLevel: 9 }).toBuffer();
  return { png, edge };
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

/**
 * Keeps the logo's original background colour with the config. An uploaded logo
 * brings it from the upload (its background is already cut out); a logo set some
 * other way is checked here. Never fails a save.
 */
export async function withLogoEdge<T extends { companyLogoUrl?: string | null; logoEdge?: string }>(config: T, previousLogoUrl: string | null): Promise<T> {
  if (!config.companyLogoUrl) return { ...config, logoEdge: "" };
  if (config.companyLogoUrl === previousLogoUrl || config.logoEdge) return config;
  return { ...config, logoEdge: await logoEdgeColorFromUrl(config.companyLogoUrl) };
}

/**
 * Cuts the solid background out of every client's current logo and stores the
 * transparent version next to the original (which is kept). Skips logos that are
 * already transparent, SVG, or can't be loaded.
 */
export async function backfillLogoCutouts(limit = 100) {
  const { getRepo } = await import("@/lib/data");
  const { createServiceClient } = await import("@/lib/supabase/server");
  const repo = await getRepo();
  const db = createServiceClient();
  const all = (await repo.listBusinesses()).filter((b) => b.config.companyLogoUrl && !/\.svg($|\?)/i.test(b.config.companyLogoUrl));
  const todo = all.filter((b) => !/\/logo-cut-\d+\.png$/.test(b.config.companyLogoUrl ?? "")).slice(0, limit);
  const done: string[] = [];
  const skipped: string[] = [];
  for (const b of todo) {
    try {
      const url = b.config.companyLogoUrl as string;
      const res = await fetch(url.startsWith("/") ? `${site.url}${url}` : url, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cut = await cutOutBackground(Buffer.from(await res.arrayBuffer()));
      if (!cut) {
        skipped.push(`${b.name} (no solid background)`);
        continue;
      }
      const path = `${b.id}/logo-cut-${Date.now()}.png`;
      const { error } = await db.storage.from("logos").upload(path, cut.png, { contentType: "image/png", upsert: true });
      if (error) throw new Error(error.message);
      const newUrl = db.storage.from("logos").getPublicUrl(path).data.publicUrl;
      await repo.updateBusiness(b.id, { config: { ...b.config, companyLogoUrl: newUrl, logoEdge: cut.edge } });
      done.push(b.name);
    } catch (e) {
      skipped.push(`${b.name} (${e instanceof Error ? e.message.slice(0, 60) : "failed"})`);
    }
  }
  return { checked: todo.length, cutOut: done.length, done, skipped };
}
