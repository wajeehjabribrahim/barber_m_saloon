"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ExpenseCategory } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { dayDate, isDayKey } from "@/lib/time";

const schema = z.object({
  title: z.string().trim().min(1, "اكتب بيان المصروف").max(150),
  category: z.enum(ExpenseCategory, { message: "تصنيف غير صالح" }),
  amount: z.coerce.number({ message: "المبلغ غير صالح" }).min(0.01, "المبلغ يجب أن يكون أكبر من صفر").max(1_000_000).transform((n) => n.toFixed(2)),
  expenseDate: z.string().refine(isDayKey, "تاريخ غير صالح").transform(dayDate),
  description: z.string().trim().max(500).optional().transform((v) => (v ? v : null)),
});

function back(path: string, key: "error" | "ok", msg: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);
}

const listFor = (d: Date) => `/admin/expenses?month=${d.toISOString().slice(0, 7)}`;

export async function createExpense(formData: FormData) {
  const user = await requireOwner();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back("/admin/expenses", "error", p.error.issues[0].message);
  await db.expense.create({ data: { ...p.data, createdById: user.id } });
  revalidatePath("/admin", "layout");
  back(listFor(p.data.expenseDate), "ok", "تم تسجيل المصروف");
}

export async function updateExpense(id: string, formData: FormData) {
  await requireOwner();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) back(`/admin/expenses/${id}`, "error", p.error.issues[0].message);
  await db.expense.update({ where: { id }, data: p.data });
  revalidatePath("/admin", "layout");
  back(listFor(p.data.expenseDate), "ok", "تم حفظ التعديلات");
}

export async function deleteExpense(id: string) {
  await requireOwner();
  await db.expense.deleteMany({ where: { id } });
  revalidatePath("/admin", "layout");
  back("/admin/expenses", "ok", "تم حذف المصروف");
}
