/**
 * Display formatting utilities (currency, numbers, text).
 */

/**
 * Format a number as Indian Rupees.
 * Example: 500 → "₹500"
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a phone number for display, adding +91 only when it isn't already
 * there. Example: "+919000000101" → "+91 9000000101", "9876543210" → "+91 9876543210".
 */
export function formatPhone(phone?: string | null): string {
  const raw = (phone ?? "").trim();
  if (!raw) return "—";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2)}`;
  if (digits.length === 10 && !raw.startsWith("+")) return `+91 ${digits}`;
  return raw;
}
