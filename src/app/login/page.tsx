import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ownerAppMetadata } from "@/lib/pwa";
import { getShopName } from "@/lib/settings";
import LoginForm from "./LoginForm";

// The name comes from Settings, so it must not be frozen at build time.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return ownerAppMetadata(await getShopName());
}

export default async function LoginPage() {
  // A home screen icon saved from this page reopens it every time, so skip the form while signed in.
  if ((await auth())?.user?.id) redirect("/admin/dashboard");
  return <LoginForm shopName={await getShopName()} />;
}
