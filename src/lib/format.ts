export function money(v: unknown, currency = "ILS") {
  return new Intl.NumberFormat("ar-u-nu-latn", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(v ?? 0));
}
