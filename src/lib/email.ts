// Resend over its HTTP API. The key stays on the server and is never logged.

export const emailCodeEnabled = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.RESEND_FROM || "onboarding@resend.dev", to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Resend refused the message (${res.status}): ${await res.text()}`);
    return res.ok;
  } catch (e) {
    console.error("Could not reach Resend:", e instanceof Error ? e.message : e);
    return false;
  }
}
