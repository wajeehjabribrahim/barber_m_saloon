import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, dayDate, fmtTime, zonedToUtc } from "@/lib/time";
import { money } from "@/lib/format";
import { orderTotal, sum } from "@/lib/finance";
import { OPEN_STATUSES } from "@/lib/queue";
import { PageHeader, Stat } from "@/components/ui";

export default async function DashboardPage() {
  await requireOwner();
  const s = await getSettings();
  const key = dateKey(new Date(), s.timezone);
  const next = new Date(key + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  const from = zonedToUtc(`${key}T00:00`, s.timezone);
  const to = zonedToUtc(`${next.toISOString().slice(0, 10)}T00:00`, s.timezone);

  const [appts, waiting, completed, expenses, lowStock] = await Promise.all([
    db.appointment.findMany({
      where: { startAt: { gte: from, lt: to }, status: { in: ["BOOKED", "CONFIRMED"] } },
      orderBy: { startAt: "asc" }, include: { customer: true, items: true },
    }),
    db.queueTicket.count({ where: { queueDate: dayDate(key), status: { in: OPEN_STATUSES } } }),
    db.serviceOrder.findMany({ where: { status: "COMPLETED", completedAt: { gte: from, lt: to } }, include: { items: true } }),
    db.expense.aggregate({ _sum: { amount: true }, where: { expenseDate: dayDate(key) } }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM "InventoryItem" WHERE active AND quantity <= "minQuantity"`,
  ]);
  const revenue = sum(completed.map((o) => orderTotal(o.items)));
  const spent = expenses._sum.amount;
  const net = spent ? revenue.minus(spent) : revenue;

  return (
    <>
      <PageHeader title="لوحة التحكم" />
      <div className="grid grid-cols-2 gap-2 mb-5 md:flex md:flex-wrap">
        <Link className="btn btn-primary col-span-2" href="/admin/appointments/new">＋ موعد جديد</Link>
        <Link className="btn" href="/admin/customers">＋ عميل جديد</Link>
        <Link className="btn" href="/admin/expenses">＋ تسجيل مصروف</Link>
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-6">
        <Stat label="خدمات منجزة اليوم" value={completed.length} />
        <Stat label="مبيعات اليوم" value={money(revenue, s.currency)} />
        <Stat label="مصروفات اليوم" value={money(spent ?? 0, s.currency)} />
        <Stat label="صافي اليوم" value={money(net, s.currency)} />
        <Stat label="في الطابور الآن" value={waiting} />
        <Stat label="مواعيد متبقية اليوم" value={appts.length} />
        <Stat label="مواد منخفضة المخزون" value={Number(lowStock[0]?.n ?? 0)} />
      </div>
      <h2 className="font-bold mb-2">مواعيد اليوم المتبقية</h2>
      <div className="tw">
        {appts.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا مواعيد متبقية اليوم</div> : (
          <table>
            <thead><tr><th>الوقت</th><th>العميل</th><th>الخدمات</th></tr></thead>
            <tbody>{appts.map((a) => (
              <tr key={a.id}>
                <td data-label="الوقت">{fmtTime(a.startAt, s.timezone)}</td>
                <td data-label="العميل">{a.customer.name}</td>
                <td data-label="الخدمات">{a.items.map((i) => i.serviceName).join("، ")}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
