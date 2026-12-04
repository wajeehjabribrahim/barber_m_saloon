import type { TicketStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { estimateQueue, orderKey } from "@/lib/estimate";
import { dateKey, dayDate } from "@/lib/time";

// The shop only uses "in queue", "done" and "cancelled". The other enum values
// remain in the schema and are treated as one of those three.
export const OPEN_STATUSES: TicketStatus[] = ["BOOKED", "WAITING", "CALLED", "IN_SERVICE", "SKIPPED"];
export const isOpen = (status: TicketStatus) => OPEN_STATUSES.includes(status);

export const ticketLabel: Record<TicketStatus, string> = {
  BOOKED: "بالدور",
  WAITING: "بالدور",
  CALLED: "بالدور",
  IN_SERVICE: "على الكرسي",
  SKIPPED: "بالدور",
  COMPLETED: "تم",
  CANCELLED: "ملغي",
  NO_SHOW: "ملغي",
};

export const todayQueueDate = (tz: string) => dayDate(dateKey(new Date(), tz));

type Item = { serviceName: string; durationMinutes: number; quantity: number };
type WithItems = { order: { items: Item[] } | null; appointment: { items: Item[] } | null };

/** A ticket's services: the order once it exists, otherwise the booked appointment. */
export const ticketItems = (t: WithItems): Item[] => t.order?.items ?? t.appointment?.items ?? [];
export const ticketMinutes = (t: WithItems) => ticketItems(t).reduce((s, i) => s + i.durationMinutes * i.quantity, 0);

type Sortable = { position: number; queueDate: Date; createdAt: Date; appointment: { startAt: Date } | null };
export const ticketKey = (t: Sortable) => orderKey(t.position, t.appointment?.startAt ?? t.createdAt, t.queueDate);

/** Whoever is on the chair comes first, then the expected / manual order. */
const chairFirst = (a: Sortable & { status: TicketStatus }, b: Sortable & { status: TicketStatus }) =>
  Number(b.status === "IN_SERVICE") - Number(a.status === "IN_SERVICE") || ticketKey(a) - ticketKey(b);

export async function loadDayQueue(queueDate: Date, bufferMinutes: number) {
  const tickets = await db.queueTicket.findMany({
    where: { queueDate },
    orderBy: { createdAt: "asc" },
    include: {
      customer: { select: { name: true } },
      order: { include: { items: true } },
      appointment: { include: { items: true } },
    },
  });
  const queue = tickets.filter((t) => isOpen(t.status)).sort(chairFirst);
  const estimates = estimateQueue(
    queue.map((t) => ({
      id: t.id,
      durationMinutes: ticketMinutes(t),
      notBefore: t.appointment?.startAt,
      startedAt: t.status === "IN_SERVICE" ? t.startedAt : null,
    })),
    bufferMinutes,
    new Date(),
  );
  return { tickets, queue, estimates };
}
