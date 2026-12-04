import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { money } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import { createService } from "./actions";

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { error, ok } = await searchParams;
  const [services, settings] = await Promise.all([db.service.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }), getSettings()]);
  return (
    <>
      <PageHeader title="الخدمات والأسعار" />
      <Flash error={error} ok={ok} />
      <details className="card mb-4">
        <summary className="cursor-pointer font-bold">＋ خدمة جديدة</summary>
        <form action={createService} className="grid gap-3 mt-3 md:grid-cols-4">
          <label className="field">اسم الخدمة<input className="input" name="name" required maxLength={100} /></label>
          <label className="field">السعر (₪)<input className="input" name="price" type="number" step="0.01" min="0" required /></label>
          <label className="field">المدة (دقيقة)<input className="input" name="durationMinutes" type="number" min="1" max="600" defaultValue={30} required /></label>
          <label className="field">وصف (اختياري)<input className="input" name="description" maxLength={500} /></label>
          <div><button className="btn btn-primary">حفظ</button></div>
        </form>
      </details>
      <div className="tw">
        {services.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا توجد خدمات</div> : (
          <table>
            <thead><tr><th>الخدمة</th><th>السعر</th><th>المدة</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td data-label="الخدمة">{s.name}</td>
                  <td data-label="السعر">{money(s.price, settings.currency)}</td>
                  <td data-label="المدة">{s.durationMinutes} د</td>
                  <td data-label="الحالة"><span className="badge">{s.active ? "فعّالة" : "معطّلة"}</span></td>
                  <td data-label=""><Link className="btn btn-sm" href={`/admin/services/${s.id}`}>تعديل</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
