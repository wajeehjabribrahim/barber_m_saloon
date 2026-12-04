import type { Metadata } from "next";
import { getShopName } from "@/lib/settings";
import LoginForm from "./LoginForm";

// The name comes from Settings, so it must not be frozen at build time.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await getShopName() };
}

export default async function LoginPage() {
  return <LoginForm shopName={await getShopName()} />;
}
