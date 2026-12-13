const DIAL_CODES: { code: string; label: string }[] = [
  { code: "+92", label: "Pakistan (+92)" },
  { code: "+91", label: "India (+91)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+966", label: "Saudi Arabia (+966)" },
  { code: "+1", label: "US/Canada (+1)" },
  { code: "+44", label: "UK (+44)" },
];

export { DIAL_CODES };

/** Build E.164 from dial code + national number (digits only). */
export function toE164(dialCode: string, national: string): string {
  const digits = national.replace(/\D/g, "");
  // Pakistan mobiles often entered with leading 0
  const normalized =
    dialCode === "+92" && digits.startsWith("0") ? digits.slice(1) : digits;
  return `${dialCode}${normalized}`;
}

export function isPlausiblePhone(e164: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(e164);
}
