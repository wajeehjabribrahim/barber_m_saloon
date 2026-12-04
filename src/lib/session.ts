import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function requireOwner() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}
