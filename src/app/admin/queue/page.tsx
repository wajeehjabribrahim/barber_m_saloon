import Link from "next/link";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { isOpen, loadDayQueue, ticketItems, ticketLabel, todayQueueDate } from "@/lib/queue";
import { waitRange } from "@/lib/estimate";
import { fmtTime } from "@/lib/time";
import { Flash, PageHeader } from "@/components/ui";
import { AutoRefresh, SubmitButton } from "@/components/client";
import { moveTicket, openOrder, startService, ticketAction, undoStart, type QueueAction } from "./actions";

type Ticket = Awaited<ReturnType<typeof loadDayQueue>>["tickets"][number];

const muted = { color: "var(--muted)" };

function Act({ t, action, label, primary, confirmText }: { t: Ticket; action: QueueAction; label: string; primary?: boolean; confirmText?: string }) {
  return (
    <form action={ticketAction.bind(null, t.id, action, "/admin/queue")}>
      <SubmitButton className={`btn w-full ${primary ? "btn-primary" : ""} ${confirmText ? "btn-bad" : ""}`} confirmText={confirmText}>{label}</SubmitButton>
    </form>
  );
}

function Info({ t }: { t: Ticket }) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex flex-wrap items-center gap-x-2">
        <b className="text-lg" dir="ltr">{t.ticketNumber}</b>
        <span>{t.customer?.name ?? "بدون اسم"}</span>
        <span className="badge">{ticketLabel[t.status]}</span>
      </div>
      <div className="text-sm" style={muted}>{ticketItems(t).map((i) => i.serviceName).join("، ")}</div>
    </div>
  );
}

const QrLink = ({ t }: { t: Ticket }) => <Link className="btn" href={`/admin/queue/ticket/${t.id}`}>QR</Link>;
const OrderButton = ({ t }: { t: Ticket }) => (
  <form action={openOrder.bind(null, t.id)}><SubmitButton className="btn w-full">الخدمات والسعر</SubmitButton></form>
);
const Empty = ({ text }: { text: string }) => <div className="card text-center" style={muted}>{text}</div>;

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { error, ok } = await searchParams;
  const s = await getSettings();
  const { tickets, queue, estimates } = await loadDayQueue(todayQueueDate(s.timezone), s.bufferMinutes);
  const finished = tickets.filter((t) => !isOpen(t.status));
  const chairBusy = queue.some((t) => t.status === "IN_SERVICE");

  const timing = (t: Ticket) => {
    const e = estimates.get(t.id);
    if (t.status === "IN_SERVICE") {
      const started = t.startedAt ? `بدأ ${fmtTime(t.startedAt, s.timezone)} · ` : "";
      return `${started}باقي حوالي ${e?.remainingMinutes ?? 0} دقيقة`;
    }
    const wait = waitRange(e?.waitMinutes ?? 0);
    return t.appointment ? `موعد ${fmtTime(t.appointment.startAt, s.timezone)} · ${wait}` : wait;
  };

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader title="طابور اليوم">
        <Link className="btn btn-primary" href="/admin/queue/new">＋ زبون بدون موعد</Link>
      </PageHeader>
      <Flash error={error} ok={ok} />

      <h2 className="font-bold mb-2">الدور ({queue.length})</h2>
      <div className="space-y-2 mb-6">
        {queue.length === 0 && <Empty text="لا أحد بالدور" />}
        {queue.map((t, i) => (
          <div key={t.id} className={`card ${i === 0 ? "card-focus" : ""}`}>
            <div className="flex items-start gap-3">
              <div className="display text-3xl font-bold w-8 text-center">{i + 1}</div>
              <div className="flex-1 min-w-0">
                <Info t={t} />
                <div className="text-sm mt-1" style={muted}>
                  {timing(t)}
                </div>
              </div>
              {t.status !== "IN_SERVICE" && (
                <div className="flex gap-1">
                  <form action={moveTicket.bind(null, t.id, "up")}><SubmitButton className="btn btn-sm" title="تقديم">▲</SubmitButton></form>
                  <form action={moveTicket.bind(null, t.id, "down")}><SubmitButton className="btn btn-sm" title="تأخير">▼</SubmitButton></form>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3 md:flex">
              {!chairBusy && (
                <form action={startService.bind(null, t.id)} className="col-span-2"><SubmitButton className="btn btn-primary w-full">▶ تم البدء</SubmitButton></form>
              )}
              {t.status === "IN_SERVICE" && (
                <form action={undoStart.bind(null, t.id)} className="col-span-2"><SubmitButton className="btn w-full">تراجع عن البدء</SubmitButton></form>
              )}
              <Act t={t} action="complete" label="✓ تم" primary />
              <Act t={t} action="cancel" label="إلغاء" confirmText="إلغاء هذا الدور؟" />
              <Link className="btn" href={t.appointment ? `/admin/appointments/${t.appointment.id}?from=queue` : `/admin/queue/ticket/${t.id}/edit`}>تعديل الموعد</Link>
              <OrderButton t={t} />
              <div className="col-span-2 grid"><QrLink t={t} /></div>
            </div>
          </div>
        ))}
      </div>

      {finished.length > 0 && (
        <details>
          <summary className="cursor-pointer font-bold mb-2">منتهية اليوم ({finished.length})</summary>
          <div className="space-y-2">
            {finished.map((t) => (
              <div key={t.id} className="card flex flex-wrap items-center gap-2">
                <Info t={t} />
                {t.status === "COMPLETED" && t.order && <Link className="btn btn-sm" href={`/admin/orders/${t.order.id}`}>الطلب</Link>}
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
