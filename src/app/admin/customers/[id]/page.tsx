import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, fmtDateTime } from "@/lib/time";
import { money } from "@/lib/format";
import { orderTotal, sum } from "@/lib/finance";
import { Flash, PageHeader, Stat } from "@/components/ui";
import { deleteCustomer, updateCustomer } from "../actions";

const apptLabel = { BOOKED: "محجوز", CONFIRMED: "محجوز", CANCELLED: "ملغي", NO_SHOW: "ملغي", CONVERTED: "تم" } as const;

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error, ok } = await searchParams;
  const [c, settings, paid] = await Promise.all([
    db.customer.findUnique({
      where: { id },
      include: {
        appointments: { orderBy: { startAt: "desc" }, take: 20, include: { items: true } },
        orders: { orderBy: { createdAt: "desc" }, take: 20, include: { items: true } },
      },
    }),
    getSettings(),
    db.serviceOrder.findMany({ where: { customerId: id, status: "COMPLETED" }, orderBy: { completedAt: "desc" }, include: { items: true } }),
  ]);
  if (!c) notFound();
  const revenue = sum(paid.map((o) => orderTotal(o.items)));
  const lastVisit = paid[0]?.completedAt;
  return (
    <>
      <PageHeader title={c.name}>
        <Link className="btn" href="/admin/customers">رجوع</Link>
      </PageHeader>
      <Flash error={error} ok={ok} />
      <div className="card card-focus text-center py-6 mb-3">
        <div className="text-sm" style={{ color: "var(--muted)" }}>إجمالي الواردات من الزبون</div>
        <div className="display text-4xl font-bold mt-1">{money(revenue, settings.currency)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <Stat label="زيارات منجزة" value={paid.length} />
        <Stat label="آخر زيارة" value={lastVisit ? dateKey(lastVisit, settings.timezone) : "—"} />
      </div>
      <form action={updateCustomer.bind(null, c.id)} className="card grid gap-3 md:grid-cols-3 mb-6">
        <label className="field">الاسم<input className="input" name="name" defaultValue={c.name} required maxLength={100} /></label>
        <label className="field">الجوال<input className="input" name="phone" type="tel" dir="ltr" defaultValue={c.phone ?? ""} maxLength={30} /></label>
        <label className="field">ملاحظات<input className="input" name="notes" defaultValue={c.notes ?? ""} maxLength={1000} /></label>
        <div className="flex gap-2"><button className="btn btn-primary">حفظ التعديلات</button></div>
      </form>

      <h2 className="font-bold mb-2">سجل المواعيد</h2>
      <div className="tw mb-6">
        {c.appointments.length === 0 ? <div className="p-5 text-center" style={{ color: "var(--muted)" }}>لا مواعيد</div> : (
          <table>
            <thead><tr><th>الموعد</th><th>الخدمات</th><th>الحالة</th></tr></thead>
            <tbody>{c.appointments.map((a) => (
              <tr key={a.id}>
                <td data-label="الموعد">{fmtDateTime(a.startAt, settings.timezone)}</td>
                <td data-label="الخدمات">{a.items.map((i) => i.serviceName).join("، ")}</td>
                <td data-label="الحالة"><span className="badge">{apptLabel[a.status]}</span></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <h2 className="font-bold mb-2">الطلبات</h2>
      <div className="tw mb-6">
        {c.orders.length === 0 ? <div className="p-5 text-center" style={{ color: "var(--muted)" }}>لا طلبات بعد</div> : (
          <table>
            <thead><tr><th>التاريخ</th><th>الخدمات</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
            <tbody>{c.orders.map((o) => (
              <tr key={o.id}>
                <td data-label="التاريخ"><Link className="underline" href={`/admin/orders/${o.id}`}>{fmtDateTime(o.createdAt, settings.timezone)}</Link></td>
                <td data-label="الخدمات">{o.items.map((i) => i.serviceName).join("، ")}</td>
                <td data-label="الإجمالي">{money(orderTotal(o.items), settings.currency)}</td>
                <td data-label="الحالة"><span className="badge">{o.status === "COMPLETED" ? "مكتمل" : o.status === "OPEN" ? "مفتوح" : "ملغي"}</span></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <form action={deleteCustomer.bind(null, c.id)}>
        <button className="btn btn-bad btn-sm">حذف العميل</button>
      </form>
    </>
  );
}
