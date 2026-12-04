import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { toLocalInput } from "@/lib/time";
import { money } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import CustomerPicker from "@/components/CustomerPicker";
import { createAppointment } from "../actions";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { error } = await searchParams;
  const [settings, customers, services] = await Promise.all([
    getSettings(),
    db.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0);

  return (
    <>
      <PageHeader title="موعد جديد">
        <Link className="btn" href="/admin/appointments">رجوع</Link>
      </PageHeader>
      <Flash error={error} />
      <form action={createAppointment} className="card grid gap-4 max-w-2xl">
        <label className="field">التاريخ والوقت
          <input className="input" type="datetime-local" name="startAt" defaultValue={toLocalInput(now, settings.timezone)} required />
        </label>
        <CustomerPicker customers={customers} required />
        <fieldset>
          <legend className="field mb-2">الخدمات</legend>
          {services.length === 0 && <p style={{ color: "var(--muted)" }}>أضف خدمات أولاً من صفحة الخدمات.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {services.map((s) => (
              <label key={s.id} className="card flex items-center gap-2 cursor-pointer" style={{ padding: 10 }}>
                <input type="checkbox" name="serviceIds" value={s.id} />
                <span className="flex-1">{s.name}</span>
                <span className="text-sm" style={{ color: "var(--muted)" }}>{money(s.price, settings.currency)} · {s.durationMinutes}د</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">ملاحظات<textarea className="input" name="notes" rows={2} maxLength={1000} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" name="force" /> تجاهل التعارض مع موعد آخر</label>
        <div><button className="btn btn-primary">حفظ الموعد وإنشاء التذكرة</button></div>
      </form>
    </>
  );
}
