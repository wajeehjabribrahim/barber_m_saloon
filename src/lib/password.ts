import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { allow, forget } from "@/lib/rate-limit";

/** Ten wrong passwords for one e-mail pause sign-in for it for 15 minutes. */
export async function checkPassword(email: string, password: string) {
  const address = email.trim().toLowerCase();
  const key = `login:${address}`;
  if (!allow(key, 10, 15 * 60_000)) return "locked" as const;
  const user = await db.user.findUnique({ where: { email: address } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  forget(key);
  return user;
}
