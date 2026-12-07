import { z } from "zod";
import type { BusinessConfig } from "@/lib/types";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const urlOrEmpty = z.string().trim().url().or(z.literal(""));
const imageUrl = urlOrEmpty.or(z.string().regex(/^\/logos\//));

export const configSchema = z.object({
  companyName: z.string().trim().min(1).max(120),
  companyLogoUrl: imageUrl,
  logoBackground: z.string().trim().toLowerCase().regex(/^(|none|#[0-9a-f]{6})$/),
  voucherImageUrl: imageUrl,
  mainHeadline: z.string().trim().min(1).max(160),
  mainSubhead: z.string().trim().max(240),
  positiveHeadline: z.string().trim().min(1).max(160),
  positiveSubhead: z.string().trim().max(240),
  negativeHeadline: z.string().trim().min(1).max(160),
  negativeSubhead: z.string().trim().max(240),
  feedbackSuccessText: z.string().trim().max(240),
  reviewLink: urlOrEmpty,
  facebook: urlOrEmpty,
  instagram: urlOrEmpty,
  website: urlOrEmpty,
});

/** Builds a BusinessConfig from the shared review-page form. */
export function configFromForm(fd: FormData, current: BusinessConfig): BusinessConfig {
  const parsed = configSchema.parse({
    companyName: str(fd, "companyName"),
    companyLogoUrl: str(fd, "companyLogoUrl"),
    logoBackground: str(fd, "logoBackground"),
    voucherImageUrl: str(fd, "voucherImageUrl"),
    mainHeadline: str(fd, "mainHeadline"),
    mainSubhead: str(fd, "mainSubhead"),
    positiveHeadline: str(fd, "positiveHeadline"),
    positiveSubhead: str(fd, "positiveSubhead"),
    negativeHeadline: str(fd, "negativeHeadline"),
    negativeSubhead: str(fd, "negativeSubhead"),
    feedbackSuccessText: str(fd, "feedbackSuccessText"),
    reviewLink: str(fd, "reviewLink"),
    facebook: str(fd, "facebook"),
    instagram: str(fd, "instagram"),
    website: str(fd, "website"),
  });
  const { facebook, instagram, website, ...rest } = parsed;
  const socialLinks = [
    facebook ? { type: "facebook", url: facebook } : null,
    instagram ? { type: "instagram", url: instagram } : null,
    website ? { type: "website", url: website } : null,
  ].filter((s): s is { type: string; url: string } => !!s);
  const reviewAppLink = rest.reviewLink === current.reviewLink ? current.reviewAppLink : "";
  // The edge colour belongs to the old logo; the save action works it out again for a new one.
  // An uploaded logo brings its original background colour from the upload.
  const sentEdge = str(fd, "logoEdge").toLowerCase();
  const logoEdge = rest.companyLogoUrl === (current.companyLogoUrl ?? "") ? current.logoEdge : /^#[0-9a-f]{6}$/.test(sentEdge) ? sentEdge : "";
  return { ...current, ...rest, reviewAppLink, logoEdge, companyLogoUrl: rest.companyLogoUrl || null, voucherImageUrl: rest.voucherImageUrl || null, socialLinks };
}
