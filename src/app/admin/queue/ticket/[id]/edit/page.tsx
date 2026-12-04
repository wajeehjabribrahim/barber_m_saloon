import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { isOpen, ticketItems } from "@/lib/queue";
import { toLocalInput } from "@/lib/time";
import { Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import DurationFields from "@/components/DurationFields";
import { openOrder, postponeWalkIn, setTicketDurations } from "../../../actions";

export default async function EditTicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error } = await searchParams;
  const [t, settings] = await Promise.all([
    db.queueTicket.findUnique({
      where: { id },
      include: { customer: true, order: { include: { items: true } }, appointment: { include: { items: true } } },
    }),
    getSettings(),
  ]);
  if (!t) notFound();
  if (t.appointmentId) redirect(`/admin/appointments/${t.appointmentId}?from=queue`);
  if (!isOpen(t.status)) redirect("/admin/queue");

  return (
    <>
      <PageHeader title="تعديل الدور">
        <Link className="btn" href="/admin/queue">رجوع</Link>
      </PageHeader>
      <Flash error={error} />
      <div className="card mb-4 max-w-2xl">
        <div><b dir="ltr">{t.ticketNumber}</b> · {t.customer?.name ?? "بدون اسم"}</div>
        <div className="mt-1">الخدمات: {ticketItems(t).map((i) => i.serviceName).join("، ")}</div>
        <form action={openOrder.bind(null, t.id)} className="mt-3">
          <SubmitButton className="btn btn-sm">تعديل الخدمات والسعر</SubmitButton>
        </form>
      </div>
      <h2 className="font-bold mb-2">مدة الحلاقة</h2>
      <form action={setTicketDurations.bind(null, t.id)} className="card grid gap-4 max-w-2xl mb-6">
        <DurationFields items={t.order?.items ?? []} />
        <div className="grid md:flex"><SubmitButton className="btn btn-primary">حفظ المدة</SubmitButton></div>
      </form>
      <h2 className="font-bold mb-2">تأجيل إلى موعد</h2>
      <form action={postponeWalkIn.bind(null, t.id)} className="card grid gap-4 max-w-2xl">
        <label className="field">التاريخ والوقت الجديد
          <input className="input" type="datetime-local" name="startAt" defaultValue={toLocalInput(new Date(), settings.timezone)} required />
        </label>
        {!t.customerId && <label className="field">اسم الزبون<input className="input" name="newName" required maxLength={100} /></label>}
        <label className="field">ملاحظات<textarea className="input" name="notes" rows={2} maxLength={1000} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" name="force" /> تجاهل التعارض مع موعد آخر</label>
        <div className="grid md:flex"><SubmitButton className="btn btn-primary">حفظ الموعد الجديد</SubmitButton></div>
      </form>
    </>
  );
}
