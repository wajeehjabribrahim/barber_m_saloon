"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";

const schema = z.object({
  name: z.string().trim().min(1, "اسم الخدمة مطلوب").max(100),
  description: z.string().trim().max(500).optional().transform((v) => (v ? v : null)),
  price: z.coerce.number({ message: "السعر غير صالح" }).min(0, "السعر غير صالح").max(100000).transform((n) => n.toFixed(2)),
  durationMinutes: z.coerce.number({ message: "المدة غير صالحة" }).int().min(1, "المدة غير صالحة").max(600),
});

function back(path: string, key: "error" | "ok", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function createService(formData: FormData) {
  await requireOwner();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back("/admin/services", "error", p.error.issues[0].message);
  await db.service.create({ data: p.data });
  revalidatePath("/admin/services");
  back("/admin/services", "ok", "تمت إضافة الخدمة");
}

export async function updateService(id: string, formData: FormData) {
  await requireOwner();
  const path = `/admin/services/${id}`;
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back(path, "error", p.error.issues[0].message);
  await db.service.update({ where: { id }, data: { ...p.data, active: formData.get("active") === "on" } });
  revalidatePath("/admin/services");
  back(path, "ok", "تم حفظ التعديلات (السجلات القديمة تحتفظ بالسعر القديم)");
}

export async function deleteService(id: string) {
  await requireOwner();
  const used = (await db.appointmentItem.count({ where: { serviceId: id } })) + (await db.orderItem.count({ where: { serviceId: id } }));
  if (used > 0) back(`/admin/services/${id}`, "error", "الخدمة مستخدمة في سجلات سابقة. عطّلها بدلاً من حذفها.");
  await db.service.delete({ where: { id } });
  revalidatePath("/admin/services");
  back("/admin/services", "ok", "تم حذف الخدمة");
}
