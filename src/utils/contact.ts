/** Givr's public contact details: the one place to change them */
export const SUPPORT_EMAIL = "contact@givr.ng";
export const SUPPORT_PHONE_DISPLAY = "+234 912 772 2440";
export const SUPPORT_PHONE_TEL = "tel:+2349127722440";
export const SUPPORT_WHATSAPP_URL = `https://wa.me/2349127722440?text=${encodeURIComponent("Hello Givr, I need help with ")}`;

/** A mailto link that opens the person's email app with the subject filled in */
export const supportMailto = (subject?: string) =>
  `mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
