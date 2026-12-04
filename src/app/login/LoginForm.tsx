"use client";
import { useActionState, useState } from "react";
import { login, type LoginState } from "./actions";
import Brand from "@/components/Brand";

export default function LoginForm({ shopName }: { shopName: string }) {
  const [state, action, pending] = useActionState(login, { step: "password" } as LoginState);
  // Controlled so both values survive the form reset and can be sent again with the code.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const codeStep = state.step === "code";
  return (
    <main className="min-h-screen grid place-items-center p-4">
      <form action={action} className="card w-full max-w-sm space-y-5 !p-6">
        <h1><Brand name={shopName} size="lg" /></h1>
        <p className="text-sm text-center" style={{ color: "var(--muted)" }}>{codeStep ? "رمز التحقق" : "تسجيل دخول المالك"}</p>
        {state.error && <div className="alert" role="alert">{state.error}</div>}
        {state.info && <div className="ok-alert" role="status">{state.info}</div>}
        {codeStep ? (
          <>
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="password" value={password} />
            <label className="field">الرمز المرسل إلى <span dir="ltr">{email}</span>
              <input className="input text-center text-2xl tracking-[0.4em]" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required autoFocus dir="ltr" />
            </label>
          </>
        ) : (
          <>
            <label className="field">البريد الإلكتروني
              <input className="input" name="email" type="email" required autoComplete="username" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="field">كلمة المرور
              <input className="input" name="password" type="password" required autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          </>
        )}
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "لحظة..." : codeStep ? "تأكيد ودخول" : "دخول"}</button>
        {codeStep && (
          <div className="grid grid-cols-2 gap-3">
            <button className="btn" name="intent" value="resend" formNoValidate disabled={pending}>إعادة الإرسال</button>
            <button className="btn" name="intent" value="back" formNoValidate disabled={pending}>رجوع</button>
          </div>
        )}
      </form>
    </main>
  );
}
