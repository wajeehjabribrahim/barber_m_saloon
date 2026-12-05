import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadDayQueue, ticketItems, todayQueueDate } from "@/lib/queue";
import { trackingState } from "@/lib/tracking";
import { waitRange } from "@/lib/estimate";
import { fmtDateTime } from "@/lib/time";
import { mapHref } from "@/lib/map";
import Icon from "@/components/Icon";
import { AutoRefresh } from "@/components/client";
import Brand from "@/components/Brand";

// Public page. Only render fields that are safe for anyone holding the link:
// no phone, notes, names, internal ids or other tickets.

export const metadata: Metadata = {
  title: "متابعة الدور",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const muted = { color: "var(--muted)" };
/** Below this estimated wait the customer is asked to head to the shop. */
const COME_NOW_MINUTES = 10;
const CLOSED_HEADLINE = {
  started: "تم بدء دورك",
  completed: "انتهت الخدمة، شكراً لزيارتك",
  cancelled: "هذه التذكرة ملغاة",
  expired: "انتهت صلاحية هذه التذكرة",
};

export default async function PublicTicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) notFound();

  const t = await db.queueTicket.findUnique({
    where: { publicToken: token },
    select: {
      id: true, ticketNumber: true, status: true, queueDate: true,
      order: { select: { items: { select: { serviceName: true, durationMinutes: true, quantity: true } } } },
      appointment: { select: { startAt: true, items: { select: { serviceName: true, durationMinutes: true, quantity: true } } } },
    },
  });
  if (!t) notFound();
  const s = await db.businessSettings.findUnique({ where: { id: 1 } });
  const tz = s?.timezone ?? "Asia/Jerusalem";
  const today = todayQueueDate(tz);
  const state = trackingState(t.status, t.queueDate, today);

  // Once service starts (or the ticket ends) tracking is closed: no queue lookup and no refreshing.
  if (state !== "live" && state !== "upcoming") {
    return (
      <main className="min-h-screen max-w-md mx-auto p-4 flex flex-col gap-3 text-center">
        <h1 className="my-4"><Brand name={s?.shopName ?? "صالون الحلاقة"} size="lg" /></h1>
        <div className="card card-focus py-8">
          <div className="text-sm" style={muted}>رقم تذكرتك</div>
          <div className="display text-6xl font-bold my-2" dir="ltr">{t.ticketNumber}</div>
          <div className="font-bold text-lg">{CLOSED_HEADLINE[state]}</div>
          <p className="mt-2 text-sm" style={muted}>انتهت متابعة هذه التذكرة.</p>
        </div>
      </main>
    );
  }

  const estimate = state === "live" ? (await loadDayQueue(t.queueDate, s?.bufferMinutes ?? 0)).estimates.get(t.id) : undefined;
  const comeNow = estimate !== undefined && estimate.waitMinutes < COME_NOW_MINUTES;
  const headline = state === "upcoming" ? "موعدك محجوز" : comeNow ? "دورك قرّب" : "دورك محجوز";

  const mapUrl = mapHref(s?.mapPlace);
  const message = `مرحبا أنا صاحب التذكرة ${t.ticketNumber} وبدي أسأل عن دوري`;

  return (
    <main className="min-h-screen max-w-md mx-auto p-4 flex flex-col gap-3 text-center">
      <AutoRefresh seconds={state === "live" ? 20 : 1800} />
      <h1 className="my-4"><Brand name={s?.shopName ?? "صالون الحلاقة"} size="lg" /></h1>
      <div className="card card-focus py-8">
        <div className="text-sm" style={muted}>رقم تذكرتك</div>
        <div className="display text-6xl font-bold my-2" dir="ltr">{t.ticketNumber}</div>
        <div className="font-bold text-lg">{headline}</div>
        {t.appointment && <p className="mt-2">موعدك: {fmtDateTime(t.appointment.startAt, tz)}</p>}
      </div>
      {comeNow && (
        <div className="display rounded-2xl py-6 px-4 text-2xl font-bold" style={{ background: "var(--accent)", color: "var(--accent-ink)" }} role="status">
          يلا تفضل على الصالون
        </div>
      )}
      {estimate && !comeNow && (
        // The number of people ahead is deliberately not shown: it changes when the owner reorders the queue.
        <div className="card"><div className="text-sm" style={muted}>الانتظار التقريبي</div><div className="text-lg font-bold mt-1">{waitRange(estimate.waitMinutes)}</div></div>
      )}
      {ticketItems(t).length > 0 && (
        <div className="card"><div className="text-sm" style={muted}>الخدمة المطلوبة</div>{ticketItems(t).map((i) => i.serviceName).join("، ")}</div>
      )}
      {(s?.address || mapUrl) && (
        <div className="card grid gap-3">
          <div><div className="text-sm" style={muted}>موقع الصالون</div>{s?.address && <div className="mt-1">{s.address}</div>}</div>
          {mapUrl && <a className="btn" href={mapUrl} target="_blank" rel="noreferrer"><Icon name="pin" size={18} /> افتح الموقع على الخريطة</a>}
        </div>
      )}
      {s?.whatsapp && (
        <a className="btn btn-primary text-lg" href={`https://wa.me/${s.whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">تواصل عبر واتساب</a>
      )}
      <p className="text-xs" style={muted}>الوقت تقديري وقد يتغير. تتحدّث الصفحة تلقائياً.</p>
    </main>
  );
}
