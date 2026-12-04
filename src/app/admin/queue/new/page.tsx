import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { money } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import CustomerPicker from "@/components/CustomerPicker";
import { SubmitButton } from "@/components/client";
import { addWalkIn } from "../actions";

export default async function WalkInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { error } = await searchParams;
  const [settings, customers, services] = await Promise.all([
    getSettings(),
    db.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <>
      <PageHeader title="زبون بدون موعد">
        <Link className="btn" href="/admin/queue">رجوع</Link>
      </PageHeader>
      <Flash error={error} />
      <form action={addWalkIn} className="card grid gap-4 max-w-2xl">
        <CustomerPicker customers={customers} />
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
        <div><SubmitButton className="btn btn-primary">إضافة للطابور وإنشاء QR</SubmitButton></div>
      </form>
    </>
  );
}
