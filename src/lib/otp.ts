import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { allow } from "@/lib/rate-limit";
import { getShopName } from "@/lib/settings";
import { CODE_COOLDOWN_MS, CODE_MAX_ATTEMPTS, CODE_TTL_MS, hashCode, newCode, normalizeCode } from "@/lib/login-code";

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
};

export type Issued = "sent" | "recent" | "tooMany" | "failed";

export async function issueCode(user: { id: string; email: string }): Promise<Issued> {
  const now = new Date();
  const old = await db.loginCode.findUnique({ where: { userId: user.id } });
  if (old && old.expiresAt > now && old.attempts < CODE_MAX_ATTEMPTS && now.getTime() - old.sentAt.getTime() < CODE_COOLDOWN_MS) return "recent";
  // Caps both the mail volume and how many guesses an attacker with the password gets per hour.
  if (!allow(`code:${user.id}`, 5, 60 * 60_000)) return "tooMany";

  const code = newCode();
  const data = { codeHash: hashCode(user.id, code, secret()), expiresAt: new Date(now.getTime() + CODE_TTL_MS), sentAt: now, attempts: 0 };
  await db.loginCode.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });

  const shop = await getShopName();
  const ok = await sendEmail(user.email, `${code} رمز الدخول — ${shop}`, `رمز الدخول إلى نظام ${shop}: ${code}\n\nالرمز صالح لمدة 10 دقائق. إذا لم تطلبه، غيّر كلمة المرور.`);
  if (!ok) {
    await db.loginCode.deleteMany({ where: { userId: user.id } });
    return "failed";
  }
  return "sent";
}

/** Counts the attempt before comparing, and deletes the code on success so it works once. */
export async function consumeCode(userId: string, code: string): Promise<boolean> {
  const counted = await db.loginCode.updateMany({
    where: { userId, expiresAt: { gt: new Date() }, attempts: { lt: CODE_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count !== 1) return false;
  const used = await db.loginCode.deleteMany({ where: { userId, codeHash: hashCode(userId, normalizeCode(code), secret()) } });
  return used.count === 1;
}
