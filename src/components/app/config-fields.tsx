"use client";

import { useState } from "react";
import { Field } from "@/components/app/bits";
import { ImageDrop } from "@/components/app/image-drop";
import { ReviewLinkField } from "@/components/app/review-link-field";
import { logoBackdrop } from "@/lib/logo-backdrop";
import type { BusinessConfig } from "@/lib/types";
import type { UploadResult } from "@/lib/upload-image";

type Props = {
  config: BusinessConfig;
  disabled?: boolean;
  /** Stores a dropped logo or voucher for this business (admin or owner action). */
  uploadImage: (kind: "logo" | "voucher", fd: FormData) => Promise<UploadResult>;
};

/** The review-page settings form, shared by the admin and the client dashboard. */
export function ConfigFields({ config, disabled, uploadImage }: Props) {
  const social = (type: string) => config.socialLinks.find((s) => s.type === type)?.url ?? "";
  const [logo, setLogo] = useState({ url: config.companyLogoUrl ?? "", edge: config.logoEdge });
  return (
    <div className="space-y-8">
      <fieldset className="space-y-4" disabled={disabled}>
        <legend className="t-title-3 mb-2">Branding</legend>
        <Field label="Company name shown to customers" htmlFor="companyName">
          <input id="companyName" name="companyName" className="input" defaultValue={config.companyName} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <ImageDrop
            name="companyLogoUrl"
            label="Logo"
            hint="Shown at the top of the review page."
            initial={config.companyLogoUrl}
            disabled={disabled}
            upload={(fd) => uploadImage("logo", fd)}
            onChange={(url, edge) => setLogo({ url, edge })}
          />
          <ImageDrop
            name="voucherImageUrl"
            label="Voucher (optional)"
            hint="Shown after a 4 or 5 star rating."
            initial={config.voucherImageUrl}
            disabled={disabled}
            upload={(fd) => uploadImage("voucher", fd)}
          />
        </div>
        <LogoBackground logoUrl={logo.url} edge={logo.edge} initial={config.logoBackground} />
        <ReviewLinkField initial={config.reviewLink} disabled={disabled} />
      </fieldset>

      <fieldset className="space-y-4" disabled={disabled}>
        <legend className="t-title-3 mb-2">Rating screen</legend>
        <Field label="Headline" htmlFor="mainHeadline">
          <input id="mainHeadline" name="mainHeadline" className="input" defaultValue={config.mainHeadline} required />
        </Field>
        <Field label="Subheading" htmlFor="mainSubhead">
          <input id="mainSubhead" name="mainSubhead" className="input" defaultValue={config.mainSubhead} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4" disabled={disabled}>
        <legend className="t-title-3 mb-2">After a 4 or 5 star rating</legend>
        <Field label="Headline" htmlFor="positiveHeadline">
          <input id="positiveHeadline" name="positiveHeadline" className="input" defaultValue={config.positiveHeadline} required />
        </Field>
        <Field label="Subheading" htmlFor="positiveSubhead">
          <input id="positiveSubhead" name="positiveSubhead" className="input" defaultValue={config.positiveSubhead} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4" disabled={disabled}>
        <legend className="t-title-3 mb-2">After a 1 to 3 star rating</legend>
        <Field label="Headline" htmlFor="negativeHeadline">
          <input id="negativeHeadline" name="negativeHeadline" className="input" defaultValue={config.negativeHeadline} required />
        </Field>
        <Field label="Subheading" htmlFor="negativeSubhead">
          <input id="negativeSubhead" name="negativeSubhead" className="input" defaultValue={config.negativeSubhead} />
        </Field>
        <Field label="Thank-you message after feedback is sent" htmlFor="feedbackSuccessText">
          <input id="feedbackSuccessText" name="feedbackSuccessText" className="input" defaultValue={config.feedbackSuccessText} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4" disabled={disabled}>
        <legend className="t-title-3 mb-2">Social links</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Facebook" htmlFor="facebook">
            <input id="facebook" name="facebook" className="input" defaultValue={social("facebook")} placeholder="https://facebook.com/…" />
          </Field>
          <Field label="Instagram" htmlFor="instagram">
            <input id="instagram" name="instagram" className="input" defaultValue={social("instagram")} placeholder="https://instagram.com/…" />
          </Field>
          <Field label="Website" htmlFor="website">
            <input id="website" name="website" className="input" defaultValue={social("website")} placeholder="https://…" />
          </Field>
        </div>
      </fieldset>
    </div>
  );
}

const CHOICES = [
  { value: "", label: "Logo's own colour" },
  { value: "#ffffff", label: "White" },
  { value: "none", label: "No box" },
  { value: "custom", label: "Pick a colour" },
] as const;

/**
 * The box behind the logo on the review page. "Match logo" uses the logo's own
 * edge colour, so a logo on a black square doesn't get a white border.
 */
function LogoBackground({ logoUrl, edge, initial }: { logoUrl: string; edge: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [custom, setCustom] = useState(/^#/.test(initial) && initial !== "#ffffff" ? initial : "#000000");
  const choice = value === "" || value === "none" || value === "#ffffff" ? value : "custom";
  const saved = choice === "custom" ? custom : value;
  const backdrop = logoBackdrop({ logoBackground: saved, logoEdge: edge });
  return (
    <div className="space-y-2">
      <input type="hidden" name="logoBackground" value={saved} />
      <input type="hidden" name="logoEdge" value={edge} />
      <p className="label">Box behind the logo</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Box behind the logo">
        {CHOICES.map((c) => (
          <button
            key={c.label}
            type="button"
            role="radio"
            aria-checked={choice === c.value}
            onClick={() => setValue(c.value === "custom" ? custom : c.value)}
            className={`t-small inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-medium ${
              choice === c.value ? "border-ink bg-ink text-white" : "border-border bg-bg-subtle text-fg hover:border-fg-tertiary"
            }`}
          >
            {c.value === "" ? <Swatch color={edge || "#ffffff"} /> : c.value === "#ffffff" ? <Swatch color="#ffffff" /> : c.value === "custom" ? <Swatch color={custom} /> : null}
            {c.label}
          </button>
        ))}
        {choice === "custom" ? (
          <input
            type="color"
            aria-label="Box colour"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              setValue(e.target.value);
            }}
            className="h-8 w-12 cursor-pointer rounded-md border border-border bg-transparent"
          />
        ) : null}
      </div>
      {logoUrl ? (
        <div className="flex items-center gap-4 rounded-xl bg-[#14161f] p-4">
          <div className={`inline-flex items-center justify-center ${backdrop ? "rounded-2xl px-4 py-2.5" : ""}`} style={backdrop ? { backgroundColor: backdrop } : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- preview of the logo at any address */}
            <img src={logoUrl} alt="" className={`h-auto max-h-16 w-auto max-w-[180px] object-contain ${backdrop ? "" : "rounded-lg"}`} />
          </div>
          <p className="t-small text-white/60">Preview on the review page</p>
        </div>
      ) : null}
      <p className="t-small text-fg-tertiary">
        {choice === ""
          ? edge
            ? "Uses your logo's original background colour. The logo's background is see-through, so any colour fits without a border."
            : "Your logo has no solid background, so it sits on white. Transparent logo with light text? Pick a dark colour."
          : choice === "none"
            ? "The logo sits straight on the dark page. Best for transparent logos with light colours."
            : "Shown behind your logo on the review page."}
      </p>
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <span className="inline-block size-3.5 rounded-full border border-black/15" style={{ backgroundColor: color }} aria-hidden />;
}
