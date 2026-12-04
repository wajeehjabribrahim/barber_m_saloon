"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { isOpen, OPEN_STATUSES, ticketKey, ticketMinutes, todayQueueDate } from "@/lib/queue";
import { dateKey, dayDate, zonedToUtc } from "@/lib/time";
import { newPublicToken, nextTicketNumber } from "@/lib/tickets";
import { readDurations } from "@/lib/durations";

/** Expected business-rule failure; its message is shown to the owner. */
class Rule extends Error {}

type Tx = Prisma.TransactionClient;

/** Serializable so two quick clicks / two tabs cannot corrupt the order or record a sale twice. */
async function run<T>(errorPath: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  let message: string;
  try {
    return await db.$transaction(fn, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 });
  } catch (e) {
    if (e instanceof Rule) message = e.message;
    else if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2034" || e.code === "P2002")) message = "حدث تعارض، حاول مرة أخرى";
    else throw e;
  }
  redirect(`${errorPath}?error=${encodeURIComponent(message)}`);
}

export async function addWalkIn(formData: FormData) {
  await requireOwner();
  const settings = await getSettings();
  const P = "/admin/queue/new";
  const serviceIds = [...new Set(formData.getAll("serviceIds").map(String))];
  const existingId = String(formData.get("customerId") ?? "");
  const newName = String(formData.get("newName") ?? "").trim().slice(0, 100);
  const newPhone = String(formData.get("newPhone") ?? "").replace(/[\s-]/g, "").slice(0, 30);

  const ticketId = await run(P, async (tx) => {
    if (serviceIds.length === 0) throw new Rule("اختر خدمة واحدة على الأقل");
    if (newPhone && !newName && !existingId) throw new Rule("اكتب اسم العميل مع رقم الجوال");
    const services = await tx.service.findMany({ where: { id: { in: serviceIds }, active: true } });
    if (services.length !== serviceIds.length) throw new Rule("إحدى الخدمات غير متاحة");

    let customerId: string | null = null;
    if (existingId) {
      if (!(await tx.customer.findUnique({ where: { id: existingId } }))) throw new Rule("العميل غير موجود");
      customerId = existingId;
    } else if (newName) {
      const byPhone = newPhone ? await tx.customer.findUnique({ where: { phone: newPhone } }) : null;
      customerId = byPhone?.id ?? (await tx.customer.create({ data: { name: newName, phone: newPhone || null } })).id;
    }

    const queueDate = todayQueueDate(settings.timezone);
    const ticket = await tx.queueTicket.create({
      data: {
        ticketNumber: await nextTicketNumber(tx, queueDate),
        publicToken: newPublicToken(),
        queueDate,
        status: "WAITING",
        customerId,
        checkedInAt: new Date(),
        order: {
          create: {
            customerId,
            items: { create: services.map((s) => ({ serviceId: s.id, serviceName: s.name, price: s.price, durationMinutes: s.durationMinutes })) },
          },
        },
      },
    });
    return ticket.id;
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/queue/ticket/${ticketId}?ok=${encodeURIComponent("تمت إضافة الزبون للطابور")}`);
}

const withOrder = { order: true, appointment: { include: { items: true } } } satisfies Prisma.QueueTicketInclude;
type TicketWithOrder = Prisma.QueueTicketGetPayload<{ include: typeof withOrder }>;

/** Appointments get their order (editable services and prices) only when first needed. */
async function ensureOrder(tx: Tx, t: TicketWithOrder) {
  if (t.order) return t.order;
  return tx.serviceOrder.create({
    data: {
      customerId: t.customerId,
      ticketId: t.id,
      items: {
        create: (t.appointment?.items ?? []).map((i) => ({
          serviceId: i.serviceId, serviceName: i.serviceName, price: i.price, durationMinutes: i.durationMinutes, quantity: i.quantity,
        })),
      },
    },
  });
}

async function findOpenTicket(tx: Tx, ticketId: string) {
  const t = await tx.queueTicket.findUnique({ where: { id: ticketId }, include: withOrder });
  if (!t || !isOpen(t.status)) throw new Rule("حالة التذكرة تغيّرت، حدّث الصفحة");
  return t;
}

export async function openOrder(ticketId: string) {
  await requireOwner();
  const orderId = await run("/admin/queue", async (tx) => (await ensureOrder(tx, await findOpenTicket(tx, ticketId))).id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/orders/${orderId}`);
}

/** A walk-in who postpones becomes a booked appointment; the ticket and its QR link stay the same. */
export async function postponeWalkIn(ticketId: string, formData: FormData) {
  const user = await requireOwner();
  const settings = await getSettings();
  const P = `/admin/queue/ticket/${ticketId}/edit`;
  const startLocal = String(formData.get("startAt") ?? "");
  const name = String(formData.get("newName") ?? "").trim().slice(0, 100);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;

  await run(P, async (tx) => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startLocal)) throw new Rule("اختر التاريخ والوقت");
    const t = await findOpenTicket(tx, ticketId);
    if (t.appointmentId) throw new Rule("هذه التذكرة مرتبطة بموعد، عدّلها من صفحة الموعد");
    const startAt = zonedToUtc(startLocal, settings.timezone);
    const queueDate = dayDate(dateKey(startAt, settings.timezone));
    if (queueDate < todayQueueDate(settings.timezone)) throw new Rule("لا يمكن التأجيل إلى يوم مضى");
    const order = await ensureOrder(tx, t);
    const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
    const endAt = new Date(startAt.getTime() + ticketMinutes({ order: { items }, appointment: null }) * 60_000);

    const conflict = await tx.appointment.findFirst({
      where: { status: { in: ["BOOKED", "CONFIRMED"] }, startAt: { lt: endAt }, endAt: { gt: startAt } },
      include: { customer: true },
    });
    if (conflict && formData.get("force") !== "on") throw new Rule(`يوجد موعد متعارض مع ${conflict.customer.name}. فعّل "تجاهل التعارض" للمتابعة.`);

    let customerId = t.customerId;
    if (!customerId) {
      if (!name) throw new Rule("اكتب اسم الزبون لحفظ الموعد");
      customerId = (await tx.customer.create({ data: { name } })).id;
      await tx.serviceOrder.update({ where: { id: order.id }, data: { customerId } });
    }
    const appt = await tx.appointment.create({
      data: {
        customerId, createdById: user.id, startAt, endAt, notes,
        items: {
          create: items.map((i) => ({ serviceId: i.serviceId, serviceName: i.serviceName, price: i.price, durationMinutes: i.durationMinutes, quantity: i.quantity })),
        },
      },
    });
    const newDay = queueDate.getTime() !== t.queueDate.getTime();
    await tx.queueTicket.update({
      where: { id: t.id },
      data: {
        appointmentId: appt.id, customerId, queueDate, status: "BOOKED", position: 0, checkedInAt: null, startedAt: null,
        ...(newDay ? { ticketNumber: await nextTicketNumber(tx, queueDate) } : {}),
      },
    });
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/queue?ok=${encodeURIComponent("تم تأجيل الدور وحفظه كموعد")}`);
}

/** Marks the customer as on the chair so the people behind see a live countdown. */
export async function startService(ticketId: string) {
  await requireOwner();
  const settings = await getSettings();
  await run("/admin/queue", async (tx) => {
    const t = await findOpenTicket(tx, ticketId);
    if (t.queueDate.getTime() !== todayQueueDate(settings.timezone).getTime()) throw new Rule("البدء متاح لدور اليوم فقط");
    const busy = await tx.queueTicket.findFirst({ where: { queueDate: t.queueDate, status: "IN_SERVICE" } });
    if (busy) throw new Rule(`في زبون على الكرسي (${busy.ticketNumber}). اضغط تم أو تراجع عن البدء أولاً`);
    await tx.queueTicket.update({ where: { id: t.id }, data: { status: "IN_SERVICE", startedAt: new Date() } });
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/queue?ok=${encodeURIComponent("بدأت الحلاقة")}`);
}

export async function undoStart(ticketId: string) {
  await requireOwner();
  await run("/admin/queue", async (tx) => {
    const t = await findOpenTicket(tx, ticketId);
    if (t.status !== "IN_SERVICE") throw new Rule("حالة التذكرة تغيّرت، حدّث الصفحة");
    await tx.queueTicket.update({ where: { id: t.id }, data: { status: t.appointmentId ? "BOOKED" : "WAITING", startedAt: null } });
  });
  revalidatePath("/admin", "layout");
  redirect("/admin/queue");
}

/** Changes how long this particular haircut takes (the service defaults stay as they are). */
export async function setTicketDurations(ticketId: string, formData: FormData) {
  await requireOwner();
  await run(`/admin/queue/ticket/${ticketId}/edit`, async (tx) => {
    const order = await ensureOrder(tx, await findOpenTicket(tx, ticketId));
    const read = readDurations(formData, await tx.orderItem.findMany({ where: { orderId: order.id } }));
    if (!read) throw new Rule("المدة يجب أن تكون بين 1 و600 دقيقة");
    for (const c of read.changes) await tx.orderItem.update({ where: { id: c.id }, data: { durationMinutes: c.durationMinutes } });
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/queue?ok=${encodeURIComponent("تم تعديل مدة الحلاقة")}`);
}

export type QueueAction = "complete" | "cancel";

/** The only two outcomes: done (counts as a cash sale) or cancelled (including no-shows). */
export async function ticketAction(ticketId: string, action: QueueAction, returnTo: string) {
  await requireOwner();
  const settings = await getSettings();
  const target = returnTo.startsWith("/admin/") ? returnTo : "/admin/queue";
  const [path, query] = target.split("?");
  await run(path, async (tx) => {
    if (action !== "complete" && action !== "cancel") throw new Rule("إجراء غير معروف");
    const t = await findOpenTicket(tx, ticketId);

    if (action === "complete") {
      const today = todayQueueDate(settings.timezone);
      if (t.queueDate > today) throw new Rule("هذا الموعد لم يأتِ يومه بعد");
      // A past appointment marked late is recorded on the day it was booked.
      const completedAt = t.queueDate < today && t.appointment ? t.appointment.startAt : new Date();
      const order = await ensureOrder(tx, t);
      await tx.serviceOrder.updateMany({ where: { id: order.id, status: "OPEN" }, data: { status: "COMPLETED", completedAt } });
      await tx.queueTicket.update({ where: { id: t.id }, data: { status: "COMPLETED", completedAt } });
    } else {
      await tx.serviceOrder.updateMany({ where: { ticketId: t.id, status: "OPEN" }, data: { status: "CANCELLED" } });
      await tx.queueTicket.update({ where: { id: t.id }, data: { status: "CANCELLED" } });
    }

    if (t.appointmentId) {
      await tx.appointment.update({ where: { id: t.appointmentId }, data: { status: action === "complete" ? "CONVERTED" : "CANCELLED" } });
    }
  });
  revalidatePath("/admin", "layout");
  const msg = action === "complete" ? "تم، وسُجّل المبلغ في المبيعات" : "تم الإلغاء";
  redirect(`${path}?${query ? query + "&" : ""}ok=${encodeURIComponent(msg)}`);
}

export async function moveTicket(ticketId: string, direction: "up" | "down") {
  await requireOwner();
  await run("/admin/queue", async (tx) => {
    const t = await tx.queueTicket.findUnique({ where: { id: ticketId } });
    if (!t) throw new Rule("التذكرة غير موجودة");
    const queue = (
      await tx.queueTicket.findMany({
        where: { queueDate: t.queueDate, status: { in: OPEN_STATUSES.filter((s) => s !== "IN_SERVICE") } },
        orderBy: { createdAt: "asc" },
        include: { appointment: { select: { startAt: true } } },
      })
    ).sort((a, b) => ticketKey(a) - ticketKey(b));
    const i = queue.findIndex((x) => x.id === ticketId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= queue.length) return;
    const mine = ticketKey(queue[i]);
    const other = ticketKey(queue[j]);
    const moved = mine === other ? other + (direction === "up" ? -1 : 1) : other;
    await tx.queueTicket.update({ where: { id: queue[i].id }, data: { position: moved } });
    await tx.queueTicket.update({ where: { id: queue[j].id }, data: { position: mine } });
  });
  revalidatePath("/admin", "layout");
  redirect("/admin/queue");
}
