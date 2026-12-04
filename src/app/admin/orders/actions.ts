"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";

const price = z.coerce.number({ message: "السعر غير صالح" }).min(0, "السعر غير صالح").max(100000).transform((n) => n.toFixed(2));

function back(orderId: string, key: "error" | "ok", msg: string): never {
  revalidatePath("/admin", "layout");
  redirect(`/admin/orders/${orderId}?${key}=${encodeURIComponent(msg)}`);
}

/** Runs `fn` only while the order is still open; returns an error message otherwise. */
async function onOpenOrder(orderId: string, fn: (tx: Prisma.TransactionClient) => Promise<string | null>) {
  try {
    return await db.$transaction(
      async (tx) => {
        const o = await tx.serviceOrder.findUnique({ where: { id: orderId }, select: { status: true } });
        if (o?.status !== "OPEN") return "لا يمكن تعديل طلب غير مفتوح";
        return fn(tx);
      },
      { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") return "حدث تعارض، حاول مرة أخرى";
    throw e;
  }
}

export async function addItem(orderId: string, formData: FormData) {
  await requireOwner();
  const serviceId = String(formData.get("serviceId") ?? "");
  const error = await onOpenOrder(orderId, async (tx) => {
    const s = await tx.service.findFirst({ where: { id: serviceId, active: true } });
    if (!s) return "اختر خدمة";
    await tx.orderItem.create({ data: { orderId, serviceId: s.id, serviceName: s.name, price: s.price, durationMinutes: s.durationMinutes } });
    return null;
  });
  back(orderId, error ? "error" : "ok", error ?? "تمت إضافة الخدمة");
}

export async function setItemPrice(orderId: string, itemId: string, formData: FormData) {
  await requireOwner();
  const p = price.safeParse(formData.get("price"));
  if (!p.success) back(orderId, "error", p.error.issues[0].message);
  const error = await onOpenOrder(orderId, async (tx) => {
    const r = await tx.orderItem.updateMany({ where: { id: itemId, orderId }, data: { price: p.data } });
    return r.count ? null : "البند غير موجود";
  });
  back(orderId, error ? "error" : "ok", error ?? "تم تعديل السعر");
}

export async function removeItem(orderId: string, itemId: string) {
  await requireOwner();
  const error = await onOpenOrder(orderId, async (tx) => {
    if ((await tx.orderItem.count({ where: { orderId } })) <= 1) return "لا يمكن حذف آخر خدمة. ألغِ التذكرة من الطابور بدلاً من ذلك.";
    await tx.orderItem.deleteMany({ where: { id: itemId, orderId } });
    return null;
  });
  back(orderId, error ? "error" : "ok", error ?? "تم حذف الخدمة");
}

/** Reverses a mistakenly completed order so it no longer counts as sales. */
export async function voidOrder(orderId: string) {
  await requireOwner();
  const r = await db.serviceOrder.updateMany({ where: { id: orderId, status: "COMPLETED" }, data: { status: "CANCELLED" } });
  back(orderId, r.count ? "ok" : "error", r.count ? "تم إلغاء الطلب ولن يُحسب ضمن المبيعات" : "الطلب ليس مكتملاً");
}
