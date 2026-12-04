import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, fmtTime, shiftDay, zonedToUtc } from "@/lib/time";
import { money } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import { isOpen } from "@/lib/queue";
import { SubmitButton } from "@/components/client";
import { ticketAction } from "../queue/actions";

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ date?: string; error?: string; ok?: string }> }) {
  await requireOwner();
  const settings = await getSettings();
  const sp = await searchParams;
  const today = dateKey(new Date(), settings.timezone);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : today;
  const from = zonedToUtc(`${day}T00:00`, settings.timezone);
  const to = zonedToUtc(`${shiftDay(day, 1)}T00:00`, settings.timezone);

  const list = await db.appointment.findMany({
    where: { startAt: { gte: from, lt: to } },
    orderBy: { startAt: "asc" },
    include: { customer: true, items: true, ticket: { include: { order: { include: { items: true } } } } },
  });
  const returnTo = `/admin/appointments?date=${day}`;

  return (
    <>
      <PageHeader title="المواعيد">
        <Link className="btn btn-primary" href="/admin/appointments/new">＋ موعد جديد</Link>
      </PageHeader>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Link className="btn btn-sm" href={`/admin/appointments?date=${shiftDay(day, -1)}`}>→ السابق</Link>
        <form className="flex gap-2">
          <input className="input" type="date" name="date" defaultValue={day} />
          <button className="btn">عرض</button>
        </form>
        <Link className="btn btn-sm" href={`/admin/appointments?date=${shiftDay(day, 1)}`}>التالي ←</Link>
        {day !== today && <Link className="btn btn-sm" href="/admin/appointments">اليوم</Link>}
      </div>
      <div className="tw">
        {list.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا مواعيد في هذا اليوم</div> : (
          <table>
            <thead><tr><th>الوقت</th><th>العميل</th><th>الجوال</th><th>الخدمات</th><th>المبلغ</th><th>التذكرة</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {list.map((a) => {
                const ticket = a.ticket;
                const open = ticket ? isOpen(ticket.status) : false;
                const state = open ? "محجوز" : ticket?.status === "COMPLETED" ? "تم" : "ملغي";
                const items = a.ticket?.order?.items ?? a.items;
                const total = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
                return (
                  <tr key={a.id}>
                    <td data-label="الوقت">{fmtTime(a.startAt, settings.timezone)} – {fmtTime(a.endAt, settings.timezone)}</td>
                    <td data-label="العميل">{a.customer.name}</td>
                    <td data-label="الجوال" dir="ltr" className="text-right">{a.customer.phone ?? "—"}</td>
                    <td data-label="الخدمات">{items.map((i) => i.serviceName).join("، ")}</td>
                    <td data-label="المبلغ">{money(total, settings.currency)}</td>
                    <td data-label="التذكرة" dir="ltr" className="text-right">{a.ticket ? <Link className="underline" href={`/admin/queue/ticket/${a.ticket.id}`}>{a.ticket.ticketNumber} · QR</Link> : "—"}</td>
                    <td data-label="الحالة"><span className="badge">{state}</span></td>
                    <td data-label="">
                      <div className="flex gap-1">
                        {open && ticket && (
                          <>
                            {day <= today && (
                              <form action={ticketAction.bind(null, ticket.id, "complete", returnTo)}>
                                <SubmitButton className="btn btn-sm btn-primary">✓ تم</SubmitButton>
                              </form>
                            )}
                            <form action={ticketAction.bind(null, ticket.id, "cancel", returnTo)}>
                              <SubmitButton className="btn btn-sm btn-bad" confirmText="إلغاء الموعد؟">إلغاء</SubmitButton>
                            </form>
                            <Link className="btn btn-sm" href={`/admin/appointments/${a.id}`}>تعديل</Link>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
