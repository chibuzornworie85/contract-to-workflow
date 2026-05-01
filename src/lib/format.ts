/** Currency / date formatting helpers. */

const CURRENCY_SYMBOL: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

export function formatMoney(value: number | null, currency: string): string {
  if (value == null) return "—";
  const symbol = CURRENCY_SYMBOL[currency] ?? `${currency} `;
  return `${symbol}${value.toLocaleString("en-US")}`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Mask an account number, leaving last 4 visible: 2086749358 → •••• •••• 9358 */
export function maskAccountNumber(acct: string | null | undefined): string {
  if (!acct) return "—";
  const last4 = acct.slice(-4);
  return `•••• •••• ${last4}`;
}
