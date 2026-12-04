"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "./Icon";

type Item = [href: string, icon: IconName, label: string];

/** The four screens used all day sit in the phone's bottom bar; the rest are under "more". */
const main: Item[] = [
  ["/admin/dashboard", "home", "الرئيسية"],
  ["/admin/queue", "queue", "الطابور"],
  ["/admin/appointments", "calendar", "المواعيد"],
  ["/admin/customers", "users", "العملاء"],
];
const extra: Item[] = [
  ["/admin/orders", "receipt", "الطلبات"],
  ["/admin/services", "scissors", "الخدمات"],
  ["/admin/inventory", "box", "المخزون"],
  ["/admin/expenses", "wallet", "المصروفات"],
  ["/admin/reports", "chart", "التقارير"],
  ["/admin/settings", "settings", "الإعدادات"],
];

const active = { background: "var(--accent)", color: "var(--accent-ink)", fontWeight: 700 };

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {[...main, ...extra].map(([href, icon, label]) => {
        const on = path.startsWith(href);
        return (
          <Link key={href} href={href} className="px-3 py-2.5 rounded-xl flex gap-3 items-center" style={on ? active : { color: "#bdbdbd" }}>
            <Icon name={icon} size={20} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const inExtra = extra.some(([href]) => path.startsWith(href));
  const tab = "flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl text-[11px]";
  return (
    <div className="app-chrome md:hidden">
      {open && (
        <>
          <button type="button" aria-label="إغلاق" className="fixed inset-0 z-30" style={{ background: "rgb(0 0 0 / .75)" }} onClick={() => setOpen(false)} />
          <div className="fixed inset-x-2 z-40 card" style={{ bottom: "calc(80px + env(safe-area-inset-bottom))", borderColor: "var(--line-strong)" }}>
            <div className="grid grid-cols-3 gap-2">
              {extra.map(([href, icon, label]) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className="flex flex-col items-center gap-1 py-3 rounded-2xl text-sm" style={path.startsWith(href) ? active : { border: "1px solid var(--line)" }}>
                  <Icon name={icon} />
                  {label}
                </Link>
              ))}
            </div>
            <div className="mt-3 text-center">{children}</div>
          </div>
        </>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 px-2 pt-2" style={{ background: "#000", borderTop: "1px solid var(--line)", paddingBottom: "calc(8px + env(safe-area-inset-bottom))" }}>
        {main.map(([href, icon, label]) => {
          const on = !open && path.startsWith(href);
          return (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={tab} style={on ? active : { color: "var(--muted)" }}>
              <Icon name={icon} />
              {label}
            </Link>
          );
        })}
        <button type="button" aria-expanded={open} className={tab} style={open || inExtra ? active : { color: "var(--muted)" }} onClick={() => setOpen(!open)}>
          <Icon name="more" />
          المزيد
        </button>
      </nav>
    </div>
  );
}
