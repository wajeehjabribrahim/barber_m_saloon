import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getSettings } from "@/lib/settings";
import { ownerAppMetadata } from "@/lib/pwa";
import { BottomNav, SideNav } from "@/components/Nav";
import Brand from "@/components/Brand";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return ownerAppMetadata((await getSettings()).shopName);
}

function Logout() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button className="text-sm py-2 underline underline-offset-4" style={{ color: "var(--muted)" }}>تسجيل الخروج</button>
    </form>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const settings = await getSettings();
  return (
    <div className="md:grid md:grid-cols-[240px_1fr] min-h-screen">
      <aside className="app-chrome hidden md:flex flex-col gap-6 p-4 sticky top-0 h-screen overflow-auto" style={{ borderInlineEnd: "1px solid var(--line)" }}>
        <Brand name={settings.shopName} />
        <SideNav />
        <div className="mt-auto text-center"><Logout /></div>
      </aside>
      <header className="app-chrome md:hidden sticky top-0 z-20 py-3" style={{ background: "#000", borderBottom: "1px solid var(--line)", paddingTop: "calc(12px + env(safe-area-inset-top))" }}>
        <Brand name={settings.shopName} />
      </header>
      <main className="p-4 pb-28 md:p-8 max-w-6xl w-full min-w-0">{children}</main>
      <BottomNav><Logout /></BottomNav>
    </div>
  );
}
