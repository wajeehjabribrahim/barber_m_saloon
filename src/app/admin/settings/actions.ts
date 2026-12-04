"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";

const blank = (v: string | undefined) => (v && v.length ? v : null);
const schema = z.object({
  shopName: z.string().trim().min(1, "اسم الصالون مطلوب").max(100),
  phone: z.string().trim().max(30).optional().transform(blank),
  whatsapp: z.string().trim().regex(/^\d{8,15}$/, "رقم واتساب: أرقام فقط بصيغة دولية").optional().or(z.literal("")).transform(blank),
  address: z.string().trim().max(200).optional().transform(blank),
  mapPlace: z.string().trim().max(500).optional().transform(blank),
  currency: z.string().trim().toUpperCase().length(3, "العملة: 3 أحرف مثل ILS"),
  timezone: z.string().trim().refine((tz) => {
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
  }, "منطقة زمنية غير صالحة"),
  bufferMinutes: z.coerce.number().int().min(0).max(120),
});

export async function saveSettings(formData: FormData) {
  await requireOwner();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) redirect(`/admin/settings?error=${encodeURIComponent(p.error.issues[0].message)}`);
  await db.businessSettings.upsert({ where: { id: 1 }, update: p.data, create: { id: 1, ...p.data } });
  revalidatePath("/admin", "layout");
  redirect(`/admin/settings?ok=${encodeURIComponent("تم الحفظ")}`);
}
