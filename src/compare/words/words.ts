import type { Lead } from "../things";

/** [one, many, what is counted]. See en.ts. */
export type Name = readonly [one: string, many?: string | null, noun?: string];
export type UnitName = "s" | "min" | "h" | "h1" | "d" | "y" | "cm" | "m" | "km" | "ft" | "mi" | "words";
export interface Words {
  readonly lead: Readonly<Record<Lead | "is", string>>;
  readonly of: string;
  readonly about: string;
  /** For screen readers, on the tap area. */
  readonly others: string;
  readonly units: Readonly<Record<UnitName, string>>;
  readonly notes: Readonly<Record<"page" | "chars" | "step" | "rate", string>>;
  readonly things: Readonly<Record<string, Name>>;
}
