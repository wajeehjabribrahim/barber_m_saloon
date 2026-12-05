import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { emailCodeEnabled } from "@/lib/email";
import { consumeCode } from "@/lib/otp";
import { checkPassword } from "@/lib/password";

const creds = z.object({ email: z.string().email(), password: z.string().min(1), code: z.string().max(20).optional() });

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The owner stays signed in: 90 days, renewed on every visit.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, code: {} },
      // This is the real gate: /api/auth can be called directly, so the code is verified here.
      async authorize(raw) {
        const p = creds.safeParse(raw);
        if (!p.success) return null;
        const user = await checkPassword(p.data.email, p.data.password);
        if (!user || user === "locked") return null;
        if (emailCodeEnabled() && !(p.data.code && (await consumeCode(user.id, p.data.code)))) return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});
