import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { toLocalInput } from "@/lib/time";
import { Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import DurationFields from "@/components/DurationFields";
import { isOpen } from "@/lib/queue";
import { openOrder } from "../../queue/actions";
import { rescheduleAppointment } from "../actions";

export default async function EditAppointmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string; from?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error, ok, from } = await searchParams;
  const fromQueue = from === "queue";
  const [a, settings] = await Promise.all([
    db.appointment.findUnique({ where: { id }, include: { customer: true, items: true, ticket: { include: { order: { include: { items: true } } } } } }),
    getSettings(),
  ]);
  if (!a) notFound();
  const editable = a.ticket ? isOpen(a.ticket.status) : false;
  const items = a.ticket?.order?.items ?? a.items;
  return (
    <>
      <PageHeader title={`موعد ${a.customer.name}`}>
        <Link className="btn" href={fromQueue ? "/admin/queue" : "/admin/appointments"}>رجوع</Link>
      </PageHeader>
      <Flash error={error} ok={ok} />
      <div className="card mb-4 max-w-2xl">
        <div>الخدمات: {items.map((i) => i.serviceName).join("، ")}</div>
        {a.ticket && <div className="mt-1">رقم التذكرة: <b dir="ltr">{a.ticket.ticketNumber}</b></div>}
        {editable && a.ticket && (
          <form action={openOrder.bind(null, a.ticket.id)} className="mt-3">
            <SubmitButton className="btn btn-sm">تعديل الخدمات والسعر</SubmitButton>
          </form>
        )}
      </div>
      {editable ? (
        <form action={rescheduleAppointment.bind(null, a.id, fromQueue)} className="card grid gap-4 max-w-2xl">
          <label className="field">التاريخ والوقت
            <input className="input" type="datetime-local" name="startAt" defaultValue={toLocalInput(a.startAt, settings.timezone)} required />
          </label>
          <DurationFields items={items} />
          <label className="field">ملاحظات<textarea className="input" name="notes" rows={2} defaultValue={a.notes ?? ""} maxLength={1000} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" name="force" /> تجاهل التعارض مع موعد آخر</label>
          <div><SubmitButton className="btn btn-primary">حفظ</SubmitButton></div>
        </form>
      ) : (
        <p style={{ color: "var(--muted)" }}>لا يمكن تعديل هذا الموعد في حالته الحالية.</p>
      )}
    </>
  );
}
