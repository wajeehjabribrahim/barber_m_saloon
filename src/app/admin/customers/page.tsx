import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { Flash, PageHeader } from "@/components/ui";
import { createCustomer } from "./actions";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; ok?: string }> }) {
  await requireOwner();
  const { q = "", error, ok } = await searchParams;
  const customers = await db.customer.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { appointments: true, orders: true } } },
  });
  return (
    <>
      <PageHeader title={`العملاء (${customers.length})`} />
      <Flash error={error} ok={ok} />
      <details className="card mb-4">
        <summary className="cursor-pointer font-bold">＋ عميل جديد</summary>
        <form action={createCustomer} className="grid gap-3 mt-3 md:grid-cols-3">
          <label className="field">الاسم<input className="input" name="name" required maxLength={100} /></label>
          <label className="field">الجوال (اختياري)<input className="input" name="phone" type="tel" dir="ltr" maxLength={30} /></label>
          <label className="field">ملاحظات<input className="input" name="notes" maxLength={1000} /></label>
          <div><button className="btn btn-primary">حفظ</button></div>
        </form>
      </details>
      <form className="mb-4 flex gap-2">
        <input className="input" name="q" defaultValue={q} placeholder="بحث بالاسم أو الجوال..." />
        <button className="btn">بحث</button>
      </form>
      <div className="tw">
        {customers.length === 0 ? (
          <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا يوجد عملاء</div>
        ) : (
          <table>
            <thead><tr><th>الاسم</th><th>الجوال</th><th>المواعيد</th><th>الطلبات</th><th>ملاحظات</th><th></th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td data-label="الاسم">{c.name}</td>
                  <td data-label="الجوال" dir="ltr" className="text-right">{c.phone ?? "—"}</td>
                  <td data-label="المواعيد">{c._count.appointments}</td>
                  <td data-label="الطلبات">{c._count.orders}</td>
                  <td data-label="ملاحظات" className="max-w-xs truncate">{c.notes ?? ""}</td>
                  <td data-label=""><Link className="btn btn-sm" href={`/admin/customers/${c.id}`}>فتح</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
