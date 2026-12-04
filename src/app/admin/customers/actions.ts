"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";

const blank = (v: string | undefined) => (v && v.length ? v : null);
const schema = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب").max(100),
  phone: z.string().trim().max(30).optional().transform((v) => blank(v?.replace(/[\s-]/g, ""))),
  notes: z.string().trim().max(1000).optional().transform(blank),
});

function back(path: string, key: "error" | "ok", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function createCustomer(formData: FormData) {
  await requireOwner();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back("/admin/customers", "error", p.error.issues[0].message);
  try {
    await db.customer.create({ data: p.data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back("/admin/customers", "error", "رقم الجوال مسجل لعميل آخر");
    throw e;
  }
  revalidatePath("/admin/customers");
  back("/admin/customers", "ok", "تمت إضافة العميل");
}

export async function updateCustomer(id: string, formData: FormData) {
  await requireOwner();
  const path = `/admin/customers/${id}`;
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back(path, "error", p.error.issues[0].message);
  try {
    await db.customer.update({ where: { id }, data: p.data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(path, "error", "رقم الجوال مسجل لعميل آخر");
    throw e;
  }
  revalidatePath("/admin/customers");
  back(path, "ok", "تم حفظ التعديلات");
}

export async function deleteCustomer(id: string) {
  await requireOwner();
  const [a, t, o] = await Promise.all([
    db.appointment.count({ where: { customerId: id } }),
    db.queueTicket.count({ where: { customerId: id } }),
    db.serviceOrder.count({ where: { customerId: id } }),
  ]);
  if (a + t + o > 0) back(`/admin/customers/${id}`, "error", "لا يمكن حذف عميل لديه سجل مواعيد أو طلبات");
  await db.customer.delete({ where: { id } });
  revalidatePath("/admin/customers");
  back("/admin/customers", "ok", "تم حذف العميل");
}
