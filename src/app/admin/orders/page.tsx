import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, dayRange, fmtTime, isDayKey, shiftDay } from "@/lib/time";
import { orderTotal, sum } from "@/lib/finance";
import { money } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";

const label = { OPEN: "مفتوح", COMPLETED: "مكتمل", CANCELLED: "ملغي" } as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireOwner();
  const s = await getSettings();
  const { date } = await searchParams;
  const today = dateKey(new Date(), s.timezone);
  const day = isDayKey(date) ? date : today;
  const range = dayRange(day, s.timezone);

  const orders = await db.serviceOrder.findMany({
    where: { OR: [{ completedAt: range }, { completedAt: null, createdAt: range }] },
    orderBy: { createdAt: "desc" },
    include: { items: true, customer: { select: { name: true } }, ticket: { select: { ticketNumber: true } } },
  });
  const completed = orders.filter((o) => o.status === "COMPLETED");
  const total = sum(completed.map((o) => orderTotal(o.items)));

  return (
    <>
      <PageHeader title="الطلبات" />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Link className="btn btn-sm" href={`/admin/orders?date=${shiftDay(day, -1)}`}>→ السابق</Link>
        <form className="flex gap-2">
          <input className="input" type="date" name="date" defaultValue={day} />
          <button className="btn">عرض</button>
        </form>
        <Link className="btn btn-sm" href={`/admin/orders?date=${shiftDay(day, 1)}`}>التالي ←</Link>
        {day !== today && <Link className="btn btn-sm" href="/admin/orders">اليوم</Link>}
      </div>
      <div className="grid gap-3 grid-cols-2 mb-4">
        <Stat label="طلبات مكتملة" value={completed.length} />
        <Stat label="المبيعات (كاش)" value={money(total, s.currency)} />
      </div>
      <div className="tw">
        {orders.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا طلبات في هذا اليوم</div> : (
          <table>
            <thead><tr><th>الوقت</th><th>التذكرة</th><th>العميل</th><th>الخدمات</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id}>
                <td data-label="الوقت">{fmtTime(o.completedAt ?? o.createdAt, s.timezone)}</td>
                <td data-label="التذكرة" dir="ltr" className="text-right">{o.ticket?.ticketNumber ?? "—"}</td>
                <td data-label="العميل">{o.customer?.name ?? "بدون اسم"}</td>
                <td data-label="الخدمات">{o.items.map((i) => i.serviceName).join("، ")}</td>
                <td data-label="الإجمالي">{money(orderTotal(o.items), s.currency)}</td>
                <td data-label="الحالة"><span className="badge">{label[o.status]}</span></td>
                <td data-label=""><Link className="btn btn-sm" href={`/admin/orders/${o.id}`}>فتح</Link></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
