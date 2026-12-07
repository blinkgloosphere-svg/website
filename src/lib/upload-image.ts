import "server-only";
import { createServiceClient } from "@/lib/supabase/server";

export type UploadResult = { ok: true; url: string; /** Logo edge colour, see logoEdgeColor. */ edge?: string } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;

/** Stores a logo or voucher in the public 'logos' bucket under the business and returns its address. */
export async function storeBusinessImage(businessId: string, kind: "logo" | "voucher", fd: FormData): Promise<UploadResult> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image first." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Image must be under 5 MB." };
  if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) return { ok: false, error: "Use a PNG, JPG, WEBP or SVG image." };
  try {
    const ext = file.type === "image/svg+xml" ? "svg" : file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${businessId}/${kind}-${Date.now()}.${ext}`;
    const db = createServiceClient();
    const bytes = Buffer.from(await file.arrayBuffer());
    // A logo on a solid square gets that square cut out, so any box colour fits it.
    let cut: { png: Buffer; edge: string } | null = null;
    if (kind === "logo" && ext !== "svg") {
      const { cutOutBackground } = await import("@/lib/logo-color");
      cut = await cutOutBackground(bytes).catch(() => null);
    }
    const stored = cut ? { path: `${businessId}/logo-cut-${Date.now()}.png`, body: cut.png, type: "image/png" } : { path, body: bytes, type: file.type };
    const { error } = await db.storage.from("logos").upload(stored.path, stored.body, { contentType: stored.type, upsert: true });
    if (error) return { ok: false, error: error.message };
    const url = db.storage.from("logos").getPublicUrl(stored.path).data.publicUrl;
    return kind === "logo" ? { ok: true, url, edge: cut?.edge ?? "" } : { ok: true, url };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Upload failed." };
  }
}
