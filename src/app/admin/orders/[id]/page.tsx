import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { fmtDateTime } from "@/lib/time";
import { orderTotal } from "@/lib/finance";
import { money } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { addItem, removeItem, setItemPrice, voidOrder } from "../actions";

const label = { OPEN: "مفتوح", COMPLETED: "مكتمل", CANCELLED: "ملغي" } as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error, ok } = await searchParams;
  const [o, s, services] = await Promise.all([
    db.serviceOrder.findUnique({ where: { id }, include: { items: true, customer: true, ticket: true } }),
    getSettings(),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!o) notFound();
  const open = o.status === "OPEN";

  return (
    <>
      <PageHeader title={`طلب ${o.ticket?.ticketNumber ?? ""}`}>
        <Link className="btn" href="/admin/queue">الطابور</Link>
        <Link className="btn" href="/admin/orders">الطلبات</Link>
      </PageHeader>
      <Flash error={error} ok={ok} />
      <div className="card mb-4">
        {o.customer?.name ?? "بدون اسم"} · <span className="badge">{label[o.status]}</span>
        <div className="text-sm" style={{ color: "var(--muted)" }}>{fmtDateTime(o.completedAt ?? o.createdAt, s.timezone)}</div>
      </div>
      <div className="tw mb-4">
        <table>
          <thead><tr><th>الخدمة</th><th>السعر</th><th></th></tr></thead>
          <tbody>
            {o.items.map((i) => (
              <tr key={i.id}>
                <td data-label="الخدمة">{i.serviceName}{i.quantity > 1 ? ` × ${i.quantity}` : ""}</td>
                <td data-label="السعر">
                  {open ? (
                    <form action={setItemPrice.bind(null, o.id, i.id)} className="flex gap-1">
                      <input className="input" style={{ width: 110 }} name="price" type="number" step="0.01" min="0" defaultValue={i.price.toFixed(2)} required />
                      <SubmitButton className="btn btn-sm">حفظ</SubmitButton>
                    </form>
                  ) : money(i.price, s.currency)}
                </td>
                <td data-label="">
                  {open && o.items.length > 1 && (
                    <form action={removeItem.bind(null, o.id, i.id)}>
                      <SubmitButton className="btn btn-sm btn-bad">حذف</SubmitButton>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            <tr><td data-label="الخدمة"><b>الإجمالي</b></td><td data-label="السعر"><b>{money(orderTotal(o.items), s.currency)}</b></td><td data-label=""></td></tr>
          </tbody>
        </table>
      </div>
      {open && (
        <form action={addItem.bind(null, o.id)} className="card flex flex-wrap gap-2 items-end">
          <label className="field flex-1">إضافة خدمة
            <select className="input" name="serviceId" required defaultValue="">
              <option value="" disabled>اختر...</option>
              {services.map((x) => <option key={x.id} value={x.id}>{x.name} - {money(x.price, s.currency)}</option>)}
            </select>
          </label>
          <SubmitButton className="btn btn-primary">إضافة</SubmitButton>
        </form>
      )}
      {o.status === "COMPLETED" && (
        <form action={voidOrder.bind(null, o.id)}>
          <SubmitButton className="btn btn-bad btn-sm" confirmText="إلغاء هذا الطلب من المبيعات؟ لا يمكن التراجع.">إلغاء الطلب (سُجّل بالخطأ)</SubmitButton>
        </form>
      )}
    </>
  );
}
