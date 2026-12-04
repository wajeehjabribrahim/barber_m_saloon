"use server";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { emailCodeEnabled } from "@/lib/email";
import { issueCode } from "@/lib/otp";
import { checkPassword } from "@/lib/password";

export type LoginState = { step: "password" | "code"; error?: string; info?: string };

const BAD_LOGIN = "البريد أو كلمة المرور غير صحيحة";
const LOCKED = "محاولات كثيرة، جرّب بعد 15 دقيقة";

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const intent = formData.get("intent");
  if (intent === "back") return { step: "password" };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();

  const user = await checkPassword(email, password);
  if (user === "locked") return { step: "password", error: LOCKED };
  if (!user) return { step: "password", error: BAD_LOGIN };

  if (emailCodeEnabled() && (intent === "resend" || !code)) {
    const issued = await issueCode(user);
    if (issued === "failed") return { step: "password", error: "تعذّر إرسال الرمز على الإيميل، جرّب مرة ثانية" };
    if (issued === "tooMany") return { step: "code", error: "طلبت رموز كثيرة، استعمل آخر رمز وصلك أو جرّب بعد ساعة" };
    return { step: "code", info: issued === "recent" ? "الرمز انبعت قبل شوي. استنى دقيقة قبل ما تطلب غيره" : "بعتنا رمز من 6 أرقام على إيميلك" };
  }

  try {
    await signIn("credentials", { email, password, code, redirect: false });
  } catch (e) {
    if (e instanceof AuthError) {
      return emailCodeEnabled() ? { step: "code", error: "الرمز غلط أو انتهت صلاحيته" } : { step: "password", error: BAD_LOGIN };
    }
    throw e;
  }
  redirect("/admin/dashboard");
}
