import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, isMonthKey, monthRange } from "@/lib/time";
import { orderTotal, summarize } from "@/lib/finance";
import { money } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import { PrintButton } from "@/components/client";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireOwner();
  const s = await getSettings();
  const sp = await searchParams;
  const month = isMonthKey(sp.month) ? sp.month : dateKey(new Date(), s.timezone).slice(0, 7);
  const range = monthRange(month, s.timezone);
  const [orders, expenses] = await Promise.all([
    db.serviceOrder.findMany({ where: { status: "COMPLETED", completedAt: range.instants }, include: { items: true } }),
    db.expense.findMany({ where: { expenseDate: range.dates } }),
  ]);
  const r = summarize(
    orders.map((o) => ({ day: dateKey(o.completedAt!, s.timezone), total: orderTotal(o.items) })),
    expenses.map((e) => ({ day: e.expenseDate.toISOString().slice(0, 10), amount: e.amount })),
  );

  return (
    <>
      <PageHeader title="الملخص المالي"><PrintButton /></PageHeader>
      <form className="flex gap-2 mb-4">
        <input className="input" style={{ maxWidth: 220 }} type="month" name="month" defaultValue={month} />
        <button className="btn">عرض</button>
      </form>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-4">
        <Stat label="خدمات منجزة" value={r.count} sub={month} />
        <Stat label="المبيعات (كاش)" value={money(r.sales, s.currency)} />
        <Stat label="المصروفات" value={money(r.expenses, s.currency)} />
        <Stat label="الصافي" value={money(r.net, s.currency)} />
      </div>
      <h2 className="font-bold mb-2">يوماً بيوم</h2>
      <div className="tw">
        {r.rows.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا حركة في هذا الشهر</div> : (
          <table>
            <thead><tr><th>اليوم</th><th>الطلبات</th><th>المبيعات</th><th>المصروفات</th><th>الصافي</th></tr></thead>
            <tbody>{r.rows.map((d) => (
              <tr key={d.day}>
                <td data-label="اليوم" dir="ltr" className="text-right"><Link className="underline" href={`/admin/orders?date=${d.day}`}>{d.day}</Link></td>
                <td data-label="الطلبات">{d.count}</td>
                <td data-label="المبيعات">{money(d.sales, s.currency)}</td>
                <td data-label="المصروفات">{money(d.expenses, s.currency)}</td>
                <td data-label="الصافي" style={{ color: d.net.isNegative() ? "var(--bad)" : "var(--ok)" }}>{money(d.net, s.currency)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
