"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, dayDate, zonedToUtc } from "@/lib/time";
import { newPublicToken, nextTicketNumber } from "@/lib/tickets";
import { isOpen } from "@/lib/queue";
import { readDurations } from "@/lib/durations";

function back(path: string, key: "error" | "ok", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}
const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

async function findConflict(start: Date, end: Date, excludeId?: string) {
  return db.appointment.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["BOOKED", "CONFIRMED"] },
      startAt: { lt: end },
      endAt: { gt: start },
    },
    include: { customer: true },
  });
}

export async function createAppointment(formData: FormData) {
  const user = await requireOwner();
  const settings = await getSettings();
  const P = "/admin/appointments/new";

  const startLocal = String(formData.get("startAt") ?? "");
  if (!LOCAL_RE.test(startLocal)) back(P, "error", "اختر تاريخ ووقت الموعد");
  const serviceIds = formData.getAll("serviceIds").map(String);
  if (serviceIds.length === 0) back(P, "error", "اختر خدمة واحدة على الأقل");

  const services = await db.service.findMany({ where: { id: { in: serviceIds }, active: true } });
  if (services.length !== new Set(serviceIds).size) back(P, "error", "إحدى الخدمات غير متاحة");

  const existingId = String(formData.get("customerId") ?? "");
  const newName = String(formData.get("newName") ?? "").trim();
  const newPhone = String(formData.get("newPhone") ?? "").replace(/[\s-]/g, "");
  if (!existingId && !newName) back(P, "error", "اختر عميلاً أو اكتب اسم عميل جديد");

  const startAt = zonedToUtc(startLocal, settings.timezone);
  const minutes = services.reduce((s, x) => s + x.durationMinutes, 0);
  const endAt = new Date(startAt.getTime() + minutes * 60_000);

  const conflict = await findConflict(startAt, endAt);
  if (conflict && formData.get("force") !== "on") {
    back(P, "error", `يوجد موعد متعارض مع ${conflict.customer.name}. فعّل "تجاهل التعارض" للمتابعة.`);
  }

  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;

  await db.$transaction(async (tx) => {
    let customerId = existingId;
    if (!customerId) {
      const byPhone = newPhone ? await tx.customer.findUnique({ where: { phone: newPhone } }) : null;
      customerId = byPhone?.id ?? (await tx.customer.create({ data: { name: newName, phone: newPhone || null } })).id;
    } else if (!(await tx.customer.findUnique({ where: { id: customerId } }))) {
      throw new Error("customer not found");
    }
    const appt = await tx.appointment.create({
      data: {
        customerId, createdById: user.id, startAt, endAt, notes,
        items: {
          create: services.map((s) => ({
            serviceId: s.id, serviceName: s.name, price: s.price, durationMinutes: s.durationMinutes,
          })),
        },
      },
    });
    const queueDate = dayDate(dateKey(startAt, settings.timezone));
    await tx.queueTicket.create({
      data: {
        ticketNumber: await nextTicketNumber(tx, queueDate),
        publicToken: newPublicToken(),
        queueDate, status: "BOOKED", customerId, appointmentId: appt.id,
      },
    });
  });

  revalidatePath("/admin/appointments");
  const day = startLocal.slice(0, 10);
  redirect(`/admin/appointments?date=${day}&ok=${encodeURIComponent("تم حجز الموعد وإنشاء التذكرة")}`);
}

export async function rescheduleAppointment(id: string, fromQueue: boolean, formData: FormData) {
  await requireOwner();
  const settings = await getSettings();
  const P = `/admin/appointments/${id}`;
  const query = fromQueue ? "from=queue&" : "";
  const fail: (msg: string) => never = (msg) => redirect(`${P}?${query}error=${encodeURIComponent(msg)}`);
  const startLocal = String(formData.get("startAt") ?? "");
  if (!LOCAL_RE.test(startLocal)) fail("تاريخ غير صالح");
  const appt = await db.appointment.findUnique({ where: { id }, include: { items: true, ticket: { include: { order: { include: { items: true } } } } } });
  if (!appt) back("/admin/appointments", "error", "الموعد غير موجود");
  if (!appt.ticket || !isOpen(appt.ticket.status)) fail("لا يمكن تعديل موعد منتهٍ أو ملغي");

  const startAt = zonedToUtc(startLocal, settings.timezone);
  const order = appt.ticket.order;
  const durations = readDurations(formData, order?.items ?? appt.items);
  if (!durations) fail("المدة يجب أن تكون بين 1 و600 دقيقة");
  const endAt = new Date(startAt.getTime() + durations.total * 60_000);
  const conflict = await findConflict(startAt, endAt, id);
  if (conflict && formData.get("force") !== "on") {
    fail(`يوجد موعد متعارض مع ${conflict.customer.name}. فعّل "تجاهل التعارض" للمتابعة.`);
  }
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;

  await db.$transaction(async (tx) => {
    await tx.appointment.update({ where: { id }, data: { startAt, endAt, notes, status: "BOOKED" } });
    for (const c of durations.changes) {
      const data = { durationMinutes: c.durationMinutes };
      if (order) await tx.orderItem.update({ where: { id: c.id }, data });
      else await tx.appointmentItem.update({ where: { id: c.id }, data });
    }
    if (appt.ticket && isOpen(appt.ticket.status)) {
      const queueDate = dayDate(dateKey(startAt, settings.timezone));
      const newDay = queueDate.getTime() !== appt.ticket.queueDate.getTime();
      // A new time drops any manual ordering so the ticket sorts by its booked time again.
      if (newDay || startAt.getTime() !== appt.startAt.getTime()) {
        await tx.queueTicket.update({
          where: { id: appt.ticket.id },
          data: { queueDate, position: 0, status: "BOOKED", startedAt: null, ...(newDay ? { ticketNumber: await nextTicketNumber(tx, queueDate) } : {}) },
        });
      }
    }
  });
  revalidatePath("/admin", "layout");
  if (fromQueue) redirect(`/admin/queue?ok=${encodeURIComponent("تم تعديل الموعد")}`);
  back(P, "ok", "تم تعديل الموعد");
}
