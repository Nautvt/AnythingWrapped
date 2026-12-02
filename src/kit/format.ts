import type { Num } from "../shapes";

/** For text facts: "date" (2026-09-20 is September 20) and "month" (2026-09 is September). */
export function formatDate(v: string, format: "date" | "month", locale: string): string {
  const [y, m, d] = v.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", calendar: "gregory", month: "long", ...(format === "date" ? { day: "numeric" } : {}) }).format(Date.UTC(y, m - 1, d || 1));
}

/** Does this unit already name the money: "euro", "dollars", "euro minder"? Then the sign in front of the number can go. */
export function saysMoney(unit: string, code: string, locale: string): boolean {
  const names = [1, 2].flatMap((n) => new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "name" }).formatToParts(n)).filter((p) => p.type === "currency").map((p) => p.value.split(/\s+/).pop()!);
  const sign = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(1).find((p) => p.type === "currency")?.value ?? code;
  const low = (s: string) => s.toLocaleLowerCase(locale);
  return [...names, code, sign].map(low).some((n) => low(unit).split(/\s+/).includes(n));
}

/** Formats: "auto", "integer", "decimal", "percent" (0.42 is 42%), "times" (1.7 is 1.7×), "currency:EUR", and "bare:EUR": the same without the sign.
 *  like: the number that decides how many decimals there are. Used while counting up. */
export function formatNumber(v: number, format: string | undefined, locale: string, like = v): string {
  const f = format ?? "auto";
  if (f.startsWith("currency:") || f.startsWith("bare:")) {
    const digits = Math.abs(v) >= 1000 || Number.isInteger(v) ? 0 : 2;
    if (f.startsWith("bare:")) return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    return new Intl.NumberFormat(locale, { style: "currency", currency: f.slice(9), maximumFractionDigits: digits }).format(v);
  }
  if (f === "percent") return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: Math.abs(like) < 0.1 ? 1 : 0 }).format(v);
  const digits = f === "integer" ? 0 : f === "decimal" ? 2 : f === "times" ? 1 : Number.isInteger(v) || Math.abs(v) >= 1000 ? 0 : 1;
  const s = new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v);
  return f === "times" ? s + "×" : s;
}

export function makeNum(value: number, format: string | undefined, locale: string): Num {
  const text = formatNumber(value, format, locale);
  // While counting up, keep the same number of decimals so the width does not jump.
  const whole = Number.isInteger(value) || Math.abs(value) >= 1000;
  return Object.freeze({
    value, text,
    at(p: number) {
      if (p >= 1) return text;
      const v = value * Math.max(0, p);
      return formatNumber(whole && !(format === "percent") ? Math.round(v) : v, format, locale, format === "percent" ? value : undefined);
    },
  });
}
