// Pure customer matching for the picker (runs in the browser, unit tested).

export type PickCustomer = { id: string; name: string; phone: string | null };

/** Lower-cases, converts Arabic digits and ignores common Arabic spelling variants. */
export function normalizeText(v: string): string {
  return v
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/** A query made only of phone characters is searched in phone numbers. */
export const isPhoneQuery = (v: string) => /^\+?[\d\s-]+$/.test(normalizeText(v));

export function matchCustomers<T extends PickCustomer>(list: T[], query: string, limit = 8): T[] {
  const q = normalizeText(query);
  if (!q) return [];
  if (isPhoneQuery(query)) {
    // Without the leading zero, "059..." also finds numbers saved as "+97259...".
    const digits = q.replace(/\D/g, "").replace(/^0/, "");
    return list.filter((c) => normalizeText(c.phone ?? "").replace(/\D/g, "").includes(digits)).slice(0, limit);
  }
  const words = q.split(" ");
  return list.filter((c) => { const n = normalizeText(c.name); return words.every((w) => n.includes(w)); }).slice(0, limit);
}
