// E-mail sign-in code rules (pure, unit tested).
import { createHmac, randomInt } from "node:crypto";

export const CODE_TTL_MS = 10 * 60_000;
export const CODE_MAX_ATTEMPTS = 5;
export const CODE_COOLDOWN_MS = 60_000;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Accepts Arabic and Persian digits and ignores spaces, since phones type them either way. */
export const normalizeCode = (v: string) =>
  v.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/\s/g, "");

export const hashCode = (userId: string, code: string, secret: string) =>
  createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
